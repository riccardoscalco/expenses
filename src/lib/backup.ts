import {
  createBackupFile,
  deleteLastBackupDownloadedAt,
  getLastBackupDownloadedAt,
  saveLastBackupDownloadedAt,
  validateBackupFile,
  type BackupFile,
} from "./db";

function localBackupDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export async function downloadBackupFile() {
  const previousTimestamp = await getLastBackupDownloadedAt();
  const timestamp = new Date().toISOString();
  let downloadStarted = false;
  let link: HTMLAnchorElement | null = null;
  let url: string | null = null;

  try {
    await saveLastBackupDownloadedAt(timestamp);

    const backup = await createBackupFile();
    const blob = await createCompressedBackupBlob(backup);

    url = URL.createObjectURL(blob);
    link = document.createElement("a");
    link.href = url;
    link.download = `family-expenses-backup-${localBackupDate()}.json.gz`;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    downloadStarted = true;
  } catch (error) {
    if (!downloadStarted) {
      link?.remove();

      if (url) {
        URL.revokeObjectURL(url);
      }

      if (previousTimestamp) {
        await saveLastBackupDownloadedAt(previousTimestamp);
      } else {
        await deleteLastBackupDownloadedAt();
      }
    }

    throw error;
  }

  try {
    window.setTimeout(() => {
      link?.remove();

      if (url) {
        URL.revokeObjectURL(url);
      }
    }, 0);
  } catch {
    link?.remove();

    if (url) {
      URL.revokeObjectURL(url);
    }
  }

  return timestamp;
}

async function createCompressedBackupBlob(backup: BackupFile) {
  const backupJson = JSON.stringify(backup);
  const stream = new Response(backupJson).body;

  if (!stream) {
    throw new Error("BACKUP_COMPRESSION_UNAVAILABLE");
  }

  const gzipStream = stream.pipeThrough(new CompressionStream("gzip"));
  const compressedBuffer = await new Response(gzipStream).arrayBuffer();

  return new Blob([compressedBuffer], { type: "application/gzip" });
}

function isCompressedBackupFile(file: File) {
  return file.name.toLowerCase().endsWith(".gz") || file.type === "application/gzip";
}

async function readBackupJson(file: File) {
  if (!isCompressedBackupFile(file)) {
    return file.text();
  }

  const stream = new Response(await file.arrayBuffer()).body;

  if (!stream) {
    throw new Error("BACKUP_DECOMPRESSION_UNAVAILABLE");
  }

  const decompressedStream = stream.pipeThrough(new DecompressionStream("gzip"));

  return new Response(decompressedStream).text();
}

export async function readBackupFile(file: File) {
  return validateBackupFile(JSON.parse(await readBackupJson(file)));
}
