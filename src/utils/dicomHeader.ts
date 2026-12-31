import { DicomIdentifiers } from "@/types/dicomUpload";

// Reads the few header fields an upload needs. Follows the backend's parser
// (care_radiology/utils/dicom.py), which checks every file again.

const SOP_INSTANCE_UID = 0x00080018;
const ACCESSION_NUMBER = 0x00080050;
const STUDY_INSTANCE_UID = 0x0020000d;
const TRANSFER_SYNTAX_UID = 0x00020010;

const ITEM = 0xfffee000;
const ITEM_DELIMITATION = 0xfffee00d;
const SEQUENCE_DELIMITATION = 0xfffee0dd;

const IMPLICIT_VR_LITTLE_ENDIAN = "1.2.840.10008.1.2";
const EXPLICIT_VR_BIG_ENDIAN = "1.2.840.10008.1.2.2";
const DEFLATED_EXPLICIT_VR_LITTLE_ENDIAN = "1.2.840.10008.1.2.1.99";

const LONG_FORM_VRS = new Set(
  "OB OD OF OL OV OW SQ SV UC UN UR UT UV".split(" "),
);
const UNDEFINED_LENGTH = 0xffffffff;
const MAX_VALUE_LENGTH = 1024;
const MAX_SEQUENCE_DEPTH = 16;

// The fields are near the start, so only a prefix is read, and a longer one
// only when a file has large elements before them.
const PREFIX_SIZES = [64 * 1024, 1024 * 1024, 16 * 1024 * 1024, 128 * 1024 * 1024];

// The backend rejects the whole request when one UID is malformed.
const UID_PATTERN = /^[0-9.]{1,64}$/;

/** The data ends before the fields: a longer prefix may have them. */
class OutOfDataError extends Error {}

interface Element {
  tag: number;
  vr: string | null;
  length: number;
}

class DicomReader {
  position = 0;
  implicitVr = false;
  littleEndian = true;
  private readonly bytes: Uint8Array;
  private readonly view: DataView;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get atEnd() {
    return this.position === this.bytes.length;
  }

  skip(length: number) {
    if (this.position + length > this.bytes.length) throw new OutOfDataError();
    this.position += length;
    return this.position - length;
  }

  text(length: number) {
    const start = this.skip(length);
    return new TextDecoder("ascii").decode(
      this.bytes.subarray(start, start + length),
    );
  }

  /** Values are padded to an even length with a space, or a null for UIDs. */
  value({ length }: Element) {
    if (length > MAX_VALUE_LENGTH) throw new Error("Implausible value length");
    let text = this.text(length);
    while (text.endsWith("\0")) text = text.slice(0, -1);
    return text.trim() || null;
  }

  header(): Element {
    const group = this.uint16();
    const tag = group * 0x10000 + this.uint16();
    if (this.implicitVr || group === 0xfffe) {
      return { tag, vr: null, length: this.uint32() };
    }
    const vr = this.text(2);
    if (!LONG_FORM_VRS.has(vr)) return { tag, vr, length: this.uint16() };
    this.skip(2);
    return { tag, vr, length: this.uint32() };
  }

  /** An undefined length before the pixel data can only be a sequence's. */
  skipElement({ vr, length }: Element, depth = 0) {
    if (length !== UNDEFINED_LENGTH) {
      this.skip(length);
      return;
    }
    if (depth >= MAX_SEQUENCE_DEPTH) throw new Error("Sequence too deep");

    const { implicitVr, littleEndian } = this;
    if (vr === "UN") {
      this.implicitVr = true;
      this.littleEndian = true;
    }
    for (;;) {
      const item = this.header();
      if (item.tag === SEQUENCE_DELIMITATION) break;
      if (item.tag !== ITEM) throw new Error("Unexpected element in sequence");
      if (item.length !== UNDEFINED_LENGTH) {
        this.skip(item.length);
        continue;
      }
      for (;;) {
        const element = this.header();
        if (element.tag === ITEM_DELIMITATION) break;
        this.skipElement(element, depth + 1);
      }
    }
    this.implicitVr = implicitVr;
    this.littleEndian = littleEndian;
  }

  private uint16() {
    return this.view.getUint16(this.skip(2), this.littleEndian);
  }

  private uint32() {
    return this.view.getUint32(this.skip(4), this.littleEndian);
  }
}

/** Reads the file meta group. Returns the transfer syntax and where it ends. */
function readFileMeta(bytes: Uint8Array) {
  const reader = new DicomReader(bytes);
  reader.skip(128);
  if (reader.text(4) !== "DICM") throw new Error("Not a DICOM file");
  let transferSyntax: string | null = null;
  for (;;) {
    const start = reader.position;
    const element = reader.header();
    if (element.tag >= 0x00030000) return { transferSyntax, end: start };
    if (element.tag === TRANSFER_SYNTAX_UID) {
      transferSyntax = reader.value(element);
    } else {
      reader.skipElement(element);
    }
  }
}

function readDataset(
  bytes: Uint8Array,
  transferSyntax: string | null,
  isComplete: boolean,
) {
  const reader = new DicomReader(bytes);
  reader.implicitVr = transferSyntax === IMPLICIT_VR_LITTLE_ENDIAN;
  reader.littleEndian = transferSyntax !== EXPLICIT_VR_BIG_ENDIAN;

  const values = new Map<number, string | null>();
  while (!(isComplete && reader.atEnd)) {
    const element = reader.header();
    // Elements are in ascending order, so the fields are absent past the last.
    if (element.tag > STUDY_INSTANCE_UID) break;
    if (
      element.tag === SOP_INSTANCE_UID ||
      element.tag === ACCESSION_NUMBER ||
      element.tag === STUDY_INSTANCE_UID
    ) {
      values.set(element.tag, reader.value(element));
      if (element.tag === STUDY_INSTANCE_UID) break;
    } else {
      reader.skipElement(element);
    }
  }
  return values;
}

/** Inflates only as much as is asked for, so a small file cannot fill memory. */
async function inflatePrefix(content: Blob, size: number) {
  const stream = content
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let length = 0;
  let isComplete = false;
  while (length < size) {
    const { done, value } = await stream.read();
    if (done) {
      isComplete = true;
      break;
    }
    chunks.push(new Uint8Array(value));
    length += value.length;
  }
  if (!isComplete) await stream.cancel();
  const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
  return { bytes, isComplete };
}

async function readPrefix(file: Blob, size: number) {
  const bytes = new Uint8Array(await file.slice(0, size).arrayBuffer());
  const { transferSyntax, end } = readFileMeta(bytes);
  if (transferSyntax === DEFLATED_EXPLICIT_VR_LITTLE_ENDIAN) {
    const dataset = await inflatePrefix(file.slice(end), size);
    return readDataset(dataset.bytes, transferSyntax, dataset.isComplete);
  }
  return readDataset(bytes.subarray(end), transferSyntax, file.size <= size);
}

/** Null when the file is not DICOM, or has no valid Study or SOP Instance UID. */
export async function readDicomIdentifiers(
  file: Blob,
): Promise<DicomIdentifiers | null> {
  for (const size of PREFIX_SIZES) {
    try {
      const values = await readPrefix(file, size);
      const studyUid = values.get(STUDY_INSTANCE_UID) ?? "";
      const sopInstanceUid = values.get(SOP_INSTANCE_UID) ?? "";
      if (!UID_PATTERN.test(studyUid) || !UID_PATTERN.test(sopInstanceUid)) {
        return null;
      }
      return {
        studyUid,
        sopInstanceUid,
        accessionNumber: values.get(ACCESSION_NUMBER) ?? null,
      };
    } catch (error) {
      if (!(error instanceof OutOfDataError)) return null;
    }
  }
  return null;
}
