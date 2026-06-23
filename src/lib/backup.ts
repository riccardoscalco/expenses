import { createBackupFile, deleteLastBackupDownloadedAt, getLastBackupDownloadedAt, saveLastBackupDownloadedAt } from "./db";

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
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });

    url = URL.createObjectURL(blob);
    link = document.createElement("a");
    link.href = url;
    link.download = `family-expenses-backup-${localBackupDate()}.json`;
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
