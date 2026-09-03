import { Capacitor } from "@capacitor/core";

export async function scanBarcode(): Promise<string | undefined> {
  if (!Capacitor.isNativePlatform()) return undefined;
  const { BarcodeScanner, BarcodeFormat } = await import("@capacitor-mlkit/barcode-scanning");
  const support = await BarcodeScanner.isSupported();
  if (!support.supported) throw new Error("Barcode scanning is not supported on this device.");
  const permission = await BarcodeScanner.requestPermissions();
  if (permission.camera !== "granted") throw new Error("Camera permission is required to scan a barcode.");
  const result = await BarcodeScanner.scan({
    formats: [BarcodeFormat.Ean13, BarcodeFormat.Ean8, BarcodeFormat.UpcA, BarcodeFormat.UpcE, BarcodeFormat.Code128],
  });
  return result.barcodes[0]?.rawValue?.trim();
}
