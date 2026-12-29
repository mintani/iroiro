/** Hands text to the browser as a file download. */
export const downloadText = (text: string, fileName: string, mediaType: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: mediaType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Firefox cancels the download if the URL is revoked in the same task.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
