/**
 * Pure TypeScript EXIF parser for extracting GPS coordinates from image files (JPEG/TIFF).
 * Zero external dependencies.
 */

export interface PhotoGPSLocation {
  hasLocation: boolean;
  latitude?: number;
  longitude?: number;
  altitude?: number;
  timestamp?: string;
  source: 'photo_exif';
}

/**
 * Extracts GPS coordinates from a File or Blob.
 */
export async function extractPhotoGPS(file: File | Blob): Promise<PhotoGPSLocation> {
  try {
    // Read up to 2MB to ensure large camera thumbnails/maker notes do not truncate EXIF GPS IFD
    const readSize = Math.min(file.size, 2097152);
    const buffer = await file.slice(0, readSize).arrayBuffer();
    const view = new DataView(buffer);

    // Verify JPEG SOI marker (0xFFD8)
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) {
      return { hasLocation: false, source: 'photo_exif' };
    }

    let offset = 2;
    const length = view.byteLength;

    while (offset + 4 < length) {
      if (view.getUint8(offset) !== 0xff) {
        break;
      }
      const marker = view.getUint8(offset + 1);

      // APP1 marker (0xFFE1) contains EXIF
      if (marker === 0xe1) {
        const segmentLength = view.getUint16(offset + 2);
        if (offset + 8 <= length) {
          const exifHeader = view.getUint32(offset + 4);
          // 'Exif' in ASCII is 0x45786966
          if (exifHeader === 0x45786966) {
            const tiffStart = offset + 10;
            return parseTIFFGPS(view, tiffStart);
          }
        }
        offset += 2 + segmentLength;
      } else if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
        // Other APPn or COM markers: skip
        const segmentLength = view.getUint16(offset + 2);
        offset += 2 + segmentLength;
      } else {
        break;
      }
    }
  } catch (err) {
    console.warn('[EXIF] Failed to parse EXIF GPS:', err);
  }

  return { hasLocation: false, source: 'photo_exif' };
}

function parseTIFFGPS(view: DataView, tiffStart: number): PhotoGPSLocation {
  if (tiffStart + 8 > view.byteLength) {
    return { hasLocation: false, source: 'photo_exif' };
  }

  const byteOrder = view.getUint16(tiffStart);
  const isLittleEndian = byteOrder === 0x4949; // 'II'

  // Validate 0x002A in TIFF header
  if (view.getUint16(tiffStart + 2, isLittleEndian) !== 0x002a) {
    return { hasLocation: false, source: 'photo_exif' };
  }

  const ifd0Offset = view.getUint32(tiffStart + 4, isLittleEndian);
  if (tiffStart + ifd0Offset + 2 > view.byteLength) {
    return { hasLocation: false, source: 'photo_exif' };
  }

  let gpsIFDOffset: number | null = null;

  // Read IFD0 entries looking for GPSInfo tag (0x8825)
  const numEntries0 = view.getUint16(tiffStart + ifd0Offset, isLittleEndian);
  let entryPtr = tiffStart + ifd0Offset + 2;

  for (let i = 0; i < numEntries0 && entryPtr + 12 <= view.byteLength; i++) {
    const tag = view.getUint16(entryPtr, isLittleEndian);
    if (tag === 0x8825) {
      gpsIFDOffset = view.getUint32(entryPtr + 8, isLittleEndian);
      break;
    }
    entryPtr += 12;
  }

  if (gpsIFDOffset === null || tiffStart + gpsIFDOffset + 2 > view.byteLength) {
    return { hasLocation: false, source: 'photo_exif' };
  }

  // Read GPS IFD entries
  const gpsPtr = tiffStart + gpsIFDOffset;
  const numGpsEntries = view.getUint16(gpsPtr, isLittleEndian);
  let curGpsEntry = gpsPtr + 2;

  let latRef = 'N';
  let lonRef = 'E';
  let latVals: number[] | null = null;
  let lonVals: number[] | null = null;
  let altitude: number | undefined;

  for (let i = 0; i < numGpsEntries && curGpsEntry + 12 <= view.byteLength; i++) {
    const tag = view.getUint16(curGpsEntry, isLittleEndian);
    const valueOffset = view.getUint32(curGpsEntry + 8, isLittleEndian);

    if (tag === 0x0001) {
      // GPSLatitudeRef
      latRef = String.fromCharCode(view.getUint8(curGpsEntry + 8)).toUpperCase();
    } else if (tag === 0x0002) {
      // GPSLatitude (3 rationals: deg, min, sec)
      latVals = readRationals(view, tiffStart + valueOffset, 3, isLittleEndian);
    } else if (tag === 0x0003) {
      // GPSLongitudeRef
      lonRef = String.fromCharCode(view.getUint8(curGpsEntry + 8)).toUpperCase();
    } else if (tag === 0x0004) {
      // GPSLongitude (3 rationals: deg, min, sec)
      lonVals = readRationals(view, tiffStart + valueOffset, 3, isLittleEndian);
    } else if (tag === 0x0006) {
      // GPSAltitude (1 rational)
      const altVals = readRationals(view, tiffStart + valueOffset, 1, isLittleEndian);
      if (altVals.length > 0) altitude = Math.round(altVals[0] * 10) / 10;
    }

    curGpsEntry += 12;
  }

  if (latVals && lonVals && latVals.length === 3 && lonVals.length === 3) {
    let lat = latVals[0] + latVals[1] / 60 + latVals[2] / 3600;
    let lon = lonVals[0] + lonVals[1] / 60 + lonVals[2] / 3600;

    if (latRef === 'S') lat = -lat;
    if (lonRef === 'W') lon = -lon;

    if (!isNaN(lat) && !isNaN(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      return {
        hasLocation: true,
        latitude: Math.round(lat * 1000000) / 1000000,
        longitude: Math.round(lon * 1000000) / 1000000,
        altitude,
        source: 'photo_exif',
      };
    }
  }

  return { hasLocation: false, source: 'photo_exif' };
}

function readRationals(view: DataView, offset: number, count: number, isLittleEndian: boolean): number[] {
  const result: number[] = [];
  if (offset + count * 8 > view.byteLength) return result;
  for (let i = 0; i < count; i++) {
    const num = view.getUint32(offset + i * 8, isLittleEndian);
    const den = view.getUint32(offset + i * 8 + 4, isLittleEndian);
    result.push(den !== 0 ? num / den : 0);
  }
  return result;
}

