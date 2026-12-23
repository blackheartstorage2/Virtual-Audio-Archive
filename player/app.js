const loadButton = document.getElementById("load");

const libraryOverlay = document.getElementById("library-overlay");
const libraryCloseButton = document.getElementById("library-close");
const libraryCancelButton = document.getElementById("library-cancel");
const libraryBackButton = document.getElementById("library-back");
const libraryOpenButton = document.getElementById("library-open");

const libraryPath = document.getElementById("library-path");
const libraryList = document.getElementById("library-list");
const librarySelection = document.getElementById("library-selection");
const powerButton = document.getElementById("power");
const ejectButton = document.getElementById("eject");
const playButton = document.getElementById("play");
const pauseButton = document.getElementById("pause");
const stopButton = document.getElementById("stop");
const previousButton = document.getElementById("previous");
const rewindButton = document.getElementById("rewind");
const forwardButton = document.getElementById("forward");
const nextButton = document.getElementById("next");

const statusDisplay = document.getElementById("status");
const discStatus = document.getElementById("disc-status");
const playStatus = document.getElementById("play-status");
const trackNumberDisplay = document.getElementById("track-number");
const timeDisplay = document.getElementById("time");
const tray = document.getElementById("tray");
const disc = document.getElementById("disc");
const trayMessage = document.getElementById("tray-message");

const artworkPanel = document.getElementById("artwork-panel");
const artworkImage = document.getElementById("artwork-image");
const artworkPlaceholder = document.querySelector(".artwork-placeholder");
const artworkPageDisplay = document.getElementById("artwork-page");
const artworkPrevious = document.getElementById("artwork-previous");
const artworkNext = document.getElementById("artwork-next");
const artworkZoomIn = document.getElementById("artwork-zoom-in");
const artworkZoomOut = document.getElementById("artwork-zoom-out");

let artworkPages = [];
let currentArtworkIndex = 0;
let artworkZoom = 1;


let poweredOn = false;
let trayOpen = false;
let loadedAlbum = null;
let currentTrackIndex = 0;
let remainingTimeMode = false;
const timeModeButton = document.getElementById("time-mode");

const audio = new Audio();
function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "--:--";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

audio.addEventListener("timeupdate", () => {
  if (remainingTimeMode && Number.isFinite(audio.duration)) {
    timeDisplay.textContent = formatTime(
      Math.max(0, audio.duration - audio.currentTime)
    );
  } else {
    timeDisplay.textContent = formatTime(audio.currentTime);
  }
});
audio.addEventListener("ended", () => {
  if (!loadedAlbum) return;

  if (currentTrackIndex < loadedAlbum.tracks.length - 1) {
    currentTrackIndex++;
    playCurrentTrack();
  } else {
    disc.classList.remove("spinning");
    playStatus.textContent = "■ STOP";
    statusDisplay.textContent = "END OF DISC";
    timeDisplay.textContent = formatTime(audio.duration);
  }
});

timeModeButton.addEventListener("click", () => {
  remainingTimeMode = !remainingTimeMode;
  timeModeButton.textContent = remainingTimeMode ? "ELAPSED" : "REMAIN";

  if (remainingTimeMode && Number.isFinite(audio.duration)) {
    timeDisplay.textContent = formatTime(
      Math.max(0, audio.duration - audio.currentTime)
    );
  } else {
    timeDisplay.textContent = formatTime(audio.currentTime);
  }
});
function playCurrentTrack() {
  if (!loadedAlbum || !loadedAlbum.tracks.length) return;

  const track = loadedAlbum.tracks[currentTrackIndex];

  audio.src = track.streaming_url;

  audio.play().catch(error => {
    console.error("Playback failed:", error);
  });

  disc.classList.add("spinning");
  playStatus.textContent = "▶ PLAY";
  statusDisplay.textContent = "PLAYING";
  discStatus.textContent = "DISC LOADED";

  trackNumberDisplay.textContent =
    String(track.number).padStart(2, "0");

  timeDisplay.textContent = "00:00";
}
let seekTimer = null;

function startSeeking(direction) {
  if (!poweredOn || trayOpen || !loadedAlbum || !audio.src) return;

  stopSeeking();

  seekTimer = setInterval(() => {
    const newPosition = audio.currentTime + (direction * 5);

    if (direction > 0 && Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(newPosition, audio.duration);
    } else {
      audio.currentTime = Math.max(0, newPosition);
    }
  }, 250);
}

function stopSeeking() {
  if (seekTimer !== null) {
    clearInterval(seekTimer);
    seekTimer = null;
  }
}
function updateControls() {
  loadButton.disabled = !poweredOn;
  ejectButton.disabled = !poweredOn;

  const playbackEnabled = poweredOn && !trayOpen;

  [
    playButton,
    pauseButton,
    stopButton,
    previousButton,
    rewindButton,
    forwardButton,
    nextButton
  ].forEach(button => {
    button.disabled = !playbackEnabled;
  });
}

function openTray() {
  trayOpen = true;
  tray.classList.add("open");
  disc.classList.remove("visible", "spinning");
  trayMessage.textContent = "DISC TRAY OPEN";
  discStatus.textContent = "TRAY OPEN";
  playStatus.textContent = "■ STOP";
  statusDisplay.textContent = "READY";
  updateControls();
}

function closeTray() {
  trayOpen = false;
  tray.classList.remove("open");
  trayMessage.textContent = "DISC TRAY";
  discStatus.textContent = "NO DISC";
  statusDisplay.textContent = "READY";
  updateControls();
}
let libraryFolders = {};
let catalogueLoaded = false;

async function loadLibraryCatalogue() {
  if (catalogueLoaded) return;

  const catalogueUrl = new URL(
    "../Library/Comedy/catalogue.json",
    window.location.href
  );

  const response = await fetch(catalogueUrl);
  if (!response.ok) {
    throw new Error("Could not load Comedy catalogue");
  }

  const catalogue = await response.json();
  const comedyItems = [];
  const artists = new Map();

  for (const [folder, album] of Object.entries(catalogue)) {
    const albumItem = {
      name: album.title,
      type: "album",
      json: new URL(album.json, catalogueUrl).href,
      artwork: album.artwork
        ? new URL(album.artwork, catalogueUrl).href
        : null
    };

    if (!folder.includes("/")) {
      const folderKey = "album:" + folder;

      libraryFolders[folderKey] = {
        type: "folder",
        name: album.title,
        items: [albumItem]
      };

      comedyItems.push({
        name: album.title,
        type: "folder",
        folderKey: folderKey
      });

      continue;
    }

    const artistKey = "artist:" + album.artist;

    if (!artists.has(album.artist)) {
      const artistFolder = {
        name: album.artist,
        type: "folder",
        folderKey: artistKey
      };

      artists.set(album.artist, artistFolder);

      libraryFolders[artistKey] = {
        type: "folder",
        name: album.artist,
        items: []
      };
    }

    libraryFolders[artistKey].items.push(albumItem);
  }

  comedyItems.push(...artists.values());

  libraryFolders["Virtual Audio Archive"] = {
    type: "folder",
    name: "Virtual Audio Archive",
    items: [
      { name: "Comedy", type: "folder", folderKey: "Comedy" },
      { name: "Music", type: "folder", folderKey: "Music" }
    ]
  };

  libraryFolders["Comedy"] = {
    type: "folder",
    name: "Comedy",
    items: comedyItems
  };

  libraryFolders["Music"] = {
    type: "folder",
    name: "Music",
    items: []
  };

  catalogueLoaded = true;
}
let currentFolder = "Virtual Audio Archive";
let selectedAlbum = null;
let folderHistory = [];

function renderLibrary() {
  const folder = libraryFolders[currentFolder];

  libraryPath.textContent = folder.name || currentFolder;
  libraryList.innerHTML = "";
  librarySelection.textContent = selectedAlbum
    ? selectedAlbum.name
    : "No album selected";

  libraryBackButton.disabled = folderHistory.length === 0;
  libraryOpenButton.disabled = !selectedAlbum;

  folder.items.forEach(item => {
    const entry = document.createElement("button");
    entry.className = "library-item";

    if (item.type === "folder") {
      entry.innerHTML = `
        <span class="library-icon" style="font-size:48px">📁</span>
        <span class="library-name">${item.name}</span>
      `;

      entry.addEventListener("click", () => {
        folderHistory.push(currentFolder);
        currentFolder = item.folderKey;
        selectedAlbum = null;
        renderLibrary();
      });
    } else {
      const artworkMarkup = item.artwork
        ? `<img src="${item.artwork}" alt="">`
        : `<span class="library-icon" style="font-size:48px">💿</span>`;

      entry.innerHTML = `
        ${artworkMarkup}
        <span class="library-name">${item.name}</span>
      `;

      entry.addEventListener("click", () => {
        selectedAlbum = item;
        renderLibrary();
      });

      entry.addEventListener("dblclick", () => {
        selectedAlbum = item;
        openSelectedAlbum();
      });
    }

    libraryList.appendChild(entry);
  });
}

libraryBackButton.addEventListener("click", () => {
  if (folderHistory.length === 0) return;

  currentFolder = folderHistory.pop();
  selectedAlbum = null;
  renderLibrary();
});
async function openLibrary() {
  if (!poweredOn) return;

  try {
    await loadLibraryCatalogue();

    currentFolder = "Virtual Audio Archive";
    selectedAlbum = null;
    folderHistory = [];

    renderLibrary();
    libraryOverlay.hidden = false;
  } catch (error) {
    console.error("Library loading failed:", error);
    librarySelection.textContent = "Unable to load library";
  }
}


function closeLibrary() {
  libraryOverlay.hidden = true;
}

function showArtworkPage() {
  if (!artworkPages.length || !selectedAlbum) return;

  artworkImage.src = new URL(
    artworkPages[currentArtworkIndex],
    new URL(selectedAlbum.json, window.location.href)
  ).href;

  artworkZoom = 1;
  artworkImage.style.transform = "scale(1)";
  artworkImage.style.width = "";
  artworkImage.style.maxWidth = "";
  artworkImage.style.maxHeight = "";

  artworkPageDisplay.textContent =
    `PAGE ${currentArtworkIndex + 1} OF ${artworkPages.length}`;

  artworkPrevious.disabled = currentArtworkIndex === 0;
  artworkNext.disabled =
    currentArtworkIndex === artworkPages.length - 1;

  artworkZoomIn.disabled = false;
  artworkZoomOut.disabled = true;
}

function renderArtwork() {
  if (!loadedAlbum) return;

  artworkPages = [];

  if (loadedAlbum.cover) {
    artworkPages.push(loadedAlbum.cover);
  }

  if (Array.isArray(loadedAlbum.pages)) {
    artworkPages.push(...loadedAlbum.pages);
  }

  currentArtworkIndex = 0;
  artworkZoom = 1;

  if (artworkPages.length === 0) {
    artworkImage.hidden = true;
    artworkPlaceholder.hidden = false;
    artworkPlaceholder.textContent = "NO ARTWORK AVAILABLE";
    artworkPageDisplay.textContent = "NO ARTWORK";
    artworkPrevious.hidden = true;
    artworkNext.hidden = true;
    artworkZoomIn.disabled = true;
    artworkZoomOut.disabled = true;
    return;
  }

  artworkImage.hidden = false;
  artworkPlaceholder.hidden = true;

  artworkPrevious.hidden = artworkPages.length < 2;
  artworkNext.hidden = artworkPages.length < 2;

  showArtworkPage();
}

artworkPrevious.addEventListener("click", () => {
  if (currentArtworkIndex <= 0) return;

  currentArtworkIndex--;
  showArtworkPage();
});

artworkNext.addEventListener("click", () => {
  if (currentArtworkIndex >= artworkPages.length - 1) return;

  currentArtworkIndex++;
  showArtworkPage();
});


artworkZoomIn.addEventListener("click", () => {
  if (artworkZoom >= 2) return;

  artworkZoom = Math.min(2, artworkZoom + 0.25);

  artworkImage.style.transform = "none";
  artworkImage.style.width = `${artworkZoom * 100}%`;
  artworkImage.style.maxWidth = "none";
  artworkImage.style.maxHeight = "none";

  artworkZoomOut.disabled = false;
  artworkZoomIn.disabled = artworkZoom >= 2;
});

artworkZoomOut.addEventListener("click", () => {
  if (artworkZoom <= 1) return;

  artworkZoom = Math.max(1, artworkZoom - 0.25);

  if (artworkZoom === 1) {
    artworkImage.style.width = "";
    artworkImage.style.maxWidth = "";
    artworkImage.style.maxHeight = "";
  } else {
    artworkImage.style.width = `${artworkZoom * 100}%`;
  }

  artworkZoomOut.disabled = artworkZoom <= 1;
  artworkZoomIn.disabled = false;
});

async function openSelectedAlbum() {
  if (!selectedAlbum) return;

  try {
    const response = await fetch(selectedAlbum.json);

    if (!response.ok) {
      throw new Error("Could not load album information");
    }

    const album = await response.json();
    loadedAlbum = album;
    console.log("ARTWORK DEBUG:", selectedAlbum.json, loadedAlbum.cover, loadedAlbum.pages, Object.keys(loadedAlbum));
    currentTrackIndex = 0;
    renderArtwork();

    disc.style.background = selectedAlbum.artwork
      ? `url("${selectedAlbum.artwork}") center / cover no-repeat`
      : "";

    disc.querySelector(".disc-label").style.display = "none";
    disc.querySelector(".disc-hole").style.display = "none";

    disc.classList.add("visible");
    disc.classList.remove("spinning");

    trayMessage.textContent = "DISC LOADED";
    discStatus.textContent = "DISC LOADED";
    statusDisplay.textContent = "READY";

    libraryOverlay.hidden = true;

    console.log("Album loaded:", album);

  } catch (error) {
    console.error(error);
    librarySelection.textContent = "Unable to load album";
  }
}

libraryOpenButton.addEventListener("click", openSelectedAlbum);

loadButton.addEventListener("click", openLibrary);
libraryCloseButton.addEventListener("click", closeLibrary);
libraryCancelButton.addEventListener("click", closeLibrary);


powerButton.addEventListener("click", () => {
  poweredOn = !poweredOn;

  if (poweredOn) {
    statusDisplay.textContent = "READY";
    discStatus.textContent = "NO DISC";
    powerButton.textContent = "POWER ON";
    openTray();
  } else {
    statusDisplay.textContent = "POWER OFF";
    discStatus.textContent = "NO DISC";
    powerButton.textContent = "POWER";
    trayOpen = false;
    disc.classList.remove("visible", "spinning");
    trayMessage.textContent = "DISC TRAY";
    updateControls();
  }
});

function ejectDisc() {
  audio.pause();
  audio.removeAttribute("src");
  audio.load();

  loadedAlbum = null;
  currentTrackIndex = 0;
  artworkPages = [];
  currentArtworkIndex = 0;
  artworkZoom = 1;

  artworkImage.removeAttribute("src");
  artworkImage.hidden = true;
  artworkPlaceholder.hidden = false;
  artworkPlaceholder.textContent = "NO ARTWORK LOADED";
  artworkPageDisplay.textContent = "NO ALBUM SELECTED";

  artworkPrevious.hidden = true;
  artworkNext.hidden = true;
  artworkZoomIn.disabled = true;
  artworkZoomOut.disabled = true;

  disc.style.background = "";
  disc.classList.remove("visible", "spinning");

  trackNumberDisplay.textContent = "--";
  timeDisplay.textContent = "00:00";
  playStatus.textContent = "■ STOP";
  discStatus.textContent = "NO DISC";
  statusDisplay.textContent = "READY";

  openTray();
}

ejectButton.addEventListener("click", () => {
  if (!poweredOn) return;

  if (trayOpen) {
    closeTray();
  } else if (loadedAlbum) {
    ejectDisc();
  } else {
    openTray();
  }
});

playButton.addEventListener("click", () => {
  if (!poweredOn || trayOpen || !loadedAlbum) return;

  if (audio.src && audio.paused) {
    audio.play().catch(error => {
      console.error("Playback failed:", error);
    });

    disc.classList.add("spinning");
    playStatus.textContent = "▶ PLAY";
    statusDisplay.textContent = "PLAYING";
  } else {
    playCurrentTrack();
  }
});

pauseButton.addEventListener("click", () => {
  if (!poweredOn || trayOpen || !loadedAlbum) return;

  audio.pause();

  playStatus.textContent = "Ⅱ PAUSE";
  statusDisplay.textContent = "PAUSED";
  disc.classList.remove("spinning");
});

stopButton.addEventListener("click", () => {
  if (!poweredOn || trayOpen || !loadedAlbum) return;

  audio.pause();
  audio.currentTime = 0;

  timeDisplay.textContent = "00:00";
  playStatus.textContent = "■ STOP";
  statusDisplay.textContent = "READY";
  disc.classList.remove("spinning");
});

previousButton.addEventListener("click", () => {
  if (!poweredOn || trayOpen || !loadedAlbum) return;
  if (currentTrackIndex === 0) return;

  currentTrackIndex--;
  playCurrentTrack();
});

nextButton.addEventListener("click", () => {
  if (!poweredOn || trayOpen || !loadedAlbum) return;
  if (currentTrackIndex >= loadedAlbum.tracks.length - 1) return;

  currentTrackIndex++;
  playCurrentTrack();
});rewindButton.addEventListener("pointerdown", () => {
  startSeeking(-1);
});

forwardButton.addEventListener("pointerdown", () => {
  startSeeking(1);
});

document.addEventListener("pointerup", stopSeeking);
document.addEventListener("pointercancel", stopSeeking);



tray.addEventListener("dragover", (event) => {
  event.preventDefault();

  if (poweredOn && trayOpen) {
    trayMessage.textContent = "RELEASE DISC HERE";
  }
});

tray.addEventListener("dragleave", () => {
  if (trayOpen) {
    trayMessage.textContent = "DISC TRAY OPEN";
  }
});

tray.addEventListener("drop", (event) => {
  event.preventDefault();

  if (!poweredOn || !trayOpen) return;

  const file = event.dataTransfer.files[0];

  if (!file || !file.type.startsWith("image/")) {
    trayMessage.textContent = "INVALID DISC IMAGE";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    disc.style.background = `url("${reader.result}") center / cover no-repeat`;

    disc.querySelector(".disc-label").style.display = "none";
    disc.querySelector(".disc-hole").style.display = "none";

    disc.classList.add("visible");

    trayMessage.textContent = "DISC LOADED";
    discStatus.textContent = "DISC LOADED";
    statusDisplay.textContent = "READY";
  };

  reader.readAsDataURL(file);
});
updateControls();
