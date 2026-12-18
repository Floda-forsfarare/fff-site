import QRCode from "qrcode";

/** The white border a reader needs around the code, in modules. */
const QUIET = 4;

/**
 * A QR code for `url` as one SVG path, a unit square per dark module, made when the page is built:
 * no script and no image file. `size` is the whole picture's side in modules, the border included.
 */
export function qrPath(url: string): { readonly size: number; readonly d: string } {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  let d = "";
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.data[row * modules.size + col]) d += `M${col + QUIET} ${row + QUIET}h1v1h-1z`;
    }
  }
  return { size: modules.size + 2 * QUIET, d };
}
