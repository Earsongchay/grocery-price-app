import { Capacitor } from "@capacitor/core";

function cameraError(error: unknown): Error {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") return new Error("Camera permission was denied. Allow camera access in your browser settings and try again.");
    if (error.name === "NotFoundError") return new Error("No camera was found on this device.");
    if (error.name === "NotReadableError") return new Error("The camera is being used by another app. Close it and try again.");
  }
  return error instanceof Error ? error : new Error("Could not open the camera.");
}

interface ScanBarcodeOptions {
  pointMessage?: string;
  cancelLabel?: string;
}

async function ensureGoogleScannerModule(
  BarcodeScanner: typeof import("@capacitor-mlkit/barcode-scanning")["BarcodeScanner"],
  installState: typeof import("@capacitor-mlkit/barcode-scanning")["GoogleBarcodeScannerModuleInstallState"],
) {
  const { available } = await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable();
  if (available) return;

  let listener: { remove: () => Promise<void> } | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await new Promise<void>((resolve, reject) => {
      const finish = (error?: Error) => {
        if (timeout) clearTimeout(timeout);
        if (error) reject(error);
        else resolve();
      };

      void BarcodeScanner.addListener("googleBarcodeScannerModuleInstallProgress", ({ state }) => {
        if (state === installState.COMPLETED) finish();
        if (state === installState.CANCELED || state === installState.FAILED) {
          finish(new Error("Could not install the Google barcode scanner. Connect to the internet, update Google Play Services, and try again."));
        }
      }).then((handle) => {
        listener = handle;
        timeout = setTimeout(() => finish(new Error("Barcode scanner installation took too long. Check the internet connection and try again.")), 120_000);
        return BarcodeScanner.installGoogleBarcodeScannerModule();
      }).catch(() => finish(new Error("Could not start the Google barcode scanner installation.")));
    });
  } finally {
    if (timeout) clearTimeout(timeout);
    await listener?.remove();
  }
}

async function scanBarcodeInBrowser(options: ScanBarcodeOptions): Promise<string | undefined> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Browser camera scanning requires a secure HTTPS page.");
  }

  const overlay = document.createElement("div");
  overlay.className = "web-scanner-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "Barcode scanner");

  const video = document.createElement("video");
  video.className = "web-scanner-video";
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;

  const guide = document.createElement("div");
  guide.className = "web-scanner-guide";

  const message = document.createElement("p");
  message.className = "web-scanner-message";
  message.textContent = options.pointMessage ?? "Point the camera at a barcode";

  const cancel = document.createElement("button");
  cancel.className = "web-scanner-cancel";
  cancel.type = "button";
  cancel.textContent = options.cancelLabel ?? "Cancel";

  overlay.append(video, guide, message, cancel);
  document.body.append(overlay);

  const { BrowserMultiFormatReader, BarcodeFormat } = await import("@zxing/browser");
  const reader = new BrowserMultiFormatReader();
  reader.possibleFormats = [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
  ];

  return new Promise((resolve, reject) => {
    let controls: { stop: () => void } | undefined;
    let finished = false;

    const finish = (value?: string, error?: unknown) => {
      if (finished) return;
      finished = true;
      controls?.stop();
      const stream = video.srcObject;
      if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      overlay.remove();
      document.body.classList.remove("camera-open");
      if (error) reject(cameraError(error));
      else resolve(value);
    };

    document.body.classList.add("camera-open");
    cancel.addEventListener("click", () => finish());

    void reader.decodeFromConstraints(
      {
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      },
      video,
      (result, _error, scannerControls) => {
        if (!result) return;
        scannerControls.stop();
        finish(result.getText().trim());
      },
    ).then((scannerControls) => {
      controls = scannerControls;
      if (finished) scannerControls.stop();
    }).catch((error: unknown) => finish(undefined, error));
  });
}

export async function scanBarcode(options: ScanBarcodeOptions = {}): Promise<string | undefined> {
  if (!Capacitor.isNativePlatform()) return scanBarcodeInBrowser(options);
  const { BarcodeScanner, BarcodeFormat, GoogleBarcodeScannerModuleInstallState } = await import("@capacitor-mlkit/barcode-scanning");
  const support = await BarcodeScanner.isSupported();
  if (!support.supported) throw new Error("Barcode scanning is not supported on this device.");
  if (Capacitor.getPlatform() === "android") {
    await ensureGoogleScannerModule(BarcodeScanner, GoogleBarcodeScannerModuleInstallState);
  }
  const permission = await BarcodeScanner.requestPermissions();
  if (permission.camera !== "granted") throw new Error("Camera permission is required to scan a barcode.");
  const result = await BarcodeScanner.scan({
    formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE, BarcodeFormat.Code128],
  });
  return result.barcodes[0]?.rawValue?.trim();
}
