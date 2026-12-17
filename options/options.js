const checkbox = document.getElementById("showAvatars");
const linkedPhotos = document.getElementById("linkedPhotos");
const remoteAvatars = document.getElementById("remoteAvatars");
const accountColors = document.getElementById("showAccountColors");
const previewLines = document.getElementById("previewLines");
const layoutSettings = document.getElementById("layoutSettings");
const status = document.getElementById("status");
let savedPreviewLines;

async function loadSettings() {
  try {
    const [showAvatars, lines, linked, remote, showAccountColors] = await Promise.all([
      browser.mailList.getShowAvatars(),
      browser.mailList.getPreviewLines(),
      browser.mailList.getLinkedPhotos(),
      browser.mailList.getRemoteAvatars(),
      browser.mailList.getShowAccountColors(),
    ]);
    checkbox.checked = showAvatars;
    linkedPhotos.checked = linked;
    remoteAvatars.checked = remote;
    accountColors.checked = showAccountColors;
    previewLines.value = lines;
    savedPreviewLines = lines;
    linkedPhotos.disabled = false;
    remoteAvatars.disabled = false;
    accountColors.disabled = false;
    checkbox.disabled = false;
    layoutSettings.disabled = false;
  } catch (error) {
    status.textContent = "Could not load the settings. Try reopening this page.";
    console.error(error);
  }
}

function bindCheckbox(input, save, changed) {
  input.addEventListener("change", async () => {
    input.disabled = true;
    try {
      await save(input.checked);
      status.textContent = "Saved.";
    } catch (error) {
      input.checked = !input.checked;
      status.textContent = "Could not save the setting. Please try again.";
      console.error(error);
    } finally {
      input.disabled = false;
    }
  });
  changed.addListener(enabled => {
    input.checked = enabled;
    status.textContent = "";
  });
}

async function savePreviewLines() {
  if (!previewLines.reportValidity()) {
    return;
  }
  const lines = previewLines.valueAsNumber;
  layoutSettings.disabled = true;
  try {
    await browser.mailList.setPreviewLines(lines);
    savedPreviewLines = lines;
    status.textContent = "Saved.";
  } catch (error) {
    previewLines.value = savedPreviewLines;
    status.textContent = "Could not save the setting. Please try again.";
    console.error(error);
  } finally {
    layoutSettings.disabled = false;
  }
}

previewLines.addEventListener("change", savePreviewLines);

const mailList = browser.mailList;
bindCheckbox(checkbox, mailList.setShowAvatars, mailList.onShowAvatarsChanged);
bindCheckbox(linkedPhotos, mailList.setLinkedPhotos, mailList.onLinkedPhotosChanged);
bindCheckbox(remoteAvatars, mailList.setRemoteAvatars, mailList.onRemoteAvatarsChanged);
bindCheckbox(accountColors, mailList.setShowAccountColors, mailList.onShowAccountColorsChanged);

loadSettings();
