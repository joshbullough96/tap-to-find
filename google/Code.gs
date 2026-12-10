// Attach to the restricted Google Form. Install an on-form-submit trigger for handleStickerSubmission.
function handleStickerSubmission(event) {
  const config = PropertiesService.getScriptProperties();
  const sheetId = config.getProperty('GOOGLE_SHEET_ID');
  const folderId = config.getProperty('GOOGLE_DRIVE_FOLDER_ID');
  if (!sheetId || !folderId) throw new Error('Sticker upload configuration is missing.');
  const submitted = new Map(event.response.getItemResponses().map(function(item) {
    return [item.getItem().getTitle(), item.getResponse()];
  }));
  const name = String(submitted.get('Sticker name') || '').trim();
  const phrase = String(submitted.get('Phrase') || '').trim();
  const uploads = submitted.get('Cartoon image');
  if (!name || name.length > 100 || !phrase || phrase.length > 250 || !Array.isArray(uploads) || uploads.length !== 1) {
    throw new Error('Expected one cartoon image, a sticker name, and a phrase.');
  }
  const file = DriveApp.getFileById(uploads[0]);
  if (!['image/png','image/jpeg','image/webp','image/gif'].includes(file.getMimeType()) ||
      file.getSize() < 1 || file.getSize() > 5 * 1024 * 1024) throw new Error('Unsupported cartoon image.');
  const key = event.response.getId();
  if (!key || !/^[A-Za-z0-9_-]{1,128}$/.test(key)) throw new Error('Invalid form response ID.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const catalog = SpreadsheetApp.openById(sheetId).getSheetByName('Stickers');
    if (!catalog) throw new Error('Stickers tab is missing.');
    if (catalog.getLastRow() > 1 && catalog.getRange(2, 1, catalog.getLastRow()-1, 1)
        .createTextFinder(key).matchEntireCell(true).findNext()) return;
    file.moveTo(DriveApp.getFolderById(folderId));
    catalog.appendRow([key, literalCell_(name), literalCell_(phrase), file.getId(), true]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function literalCell_(value) {
  // Treat text that looks like a formula as literal text.
  return /^[=+@-]/.test(value) ? "'" + value : value;
}
