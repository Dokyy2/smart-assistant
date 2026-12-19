/* Gallery image viewer with zoom, drag, swipe, and pinch. */
function updateModalImage() {
    modalImage.style.transform = `translate(${imageOffset.x}px, ${imageOffset.y}px) rotate(${imageRotation}deg) scale(${imageScale})`;
}

function openImageModal(source, title, alt, index = 0) {
    currentGalleryIndex = index;
    imageScale = 1;
    imageRotation = 0;
    imageOffset = { x: 0, y: 0 };
    imageSwipe = null;
    modalPointers.clear();
    pinchStart = null;
    modalImage.src = source;
    modalImage.alt = alt;
    modalImage.classList.remove("image-arrive");
    void modalImage.offsetWidth;
    modalImage.classList.add("image-arrive");
    if (modalImageTitle) modalImageTitle.textContent = title;
    updateModalImage();
    imageModal.classList.remove("hidden");
    if (!imageHistoryActive) {
        history.pushState({ imageModal: true }, "", location.href);
        imageHistoryActive = true;
    }
}

function openGalleryIndex(index) {
    if (!galleryItems.length) return;
    const total = galleryItems.length;
    const safeIndex = (index + total) % total;
    const item = galleryItems[safeIndex];
    openImageModal(item.src, item.title, item.alt, safeIndex);
}

function closeImageModal(fromHistory = false) {
    imageModal.classList.add("hidden");
    imageDrag = null;
    imageSwipe = null;
    if (imageHistoryActive) {
        imageHistoryActive = false;
        if (!fromHistory) {
            ignoreNextPopState = true;
            history.back();
        }
    }
}

function changeZoom(change) {
    imageScale = Math.min(3.2, Math.max(0.7, imageScale + change));
    updateModalImage();
}

