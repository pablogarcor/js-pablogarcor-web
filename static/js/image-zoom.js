/*
  Enlarged view of the images in the body of a post (.post-content img).

  The dialog is in layouts/blog/single.html, only on posts with images. This
  script turns each image into a button that opens it in the dialog:
  - fitted to the screen, never larger than the image itself;
  - "Actual size" (button, or a click/tap on the image) shows it at its real
    width with scrolling in both directions, to read small text on a phone.
  It closes with Esc, the close button or a click outside the image. Focus goes
  back to the image and the page does not scroll. Without JavaScript nothing
  changes: the images are plain images.
*/
(function () {
    "use strict";

    var dialog = document.querySelector(".image-zoom");
    var images = document.querySelectorAll(".post-content img");
    if (!dialog || typeof dialog.showModal !== "function" || !images.length) {
        return;
    }

    var root = document.documentElement;
    var stage = dialog.querySelector(".image-zoom__stage");
    var sizeButton = dialog.querySelector(".image-zoom__size");
    var closeButton = dialog.querySelector(".image-zoom__close");
    var fallbackLabel = dialog.getAttribute("data-label");
    var zoomed = document.createElement("img");
    var trigger = null;

    zoomed.className = "image-zoom__image";
    zoomed.alt = "";
    stage.appendChild(zoomed);

    function isActual() {
        return dialog.classList.contains("image-zoom--actual");
    }

    // The "Actual size" button only makes sense when the fitted image is
    // smaller than the real one.
    function updateSizeButton() {
        if (isActual()) {
            return;
        }
        var canGrow = zoomed.naturalWidth > zoomed.clientWidth + 1;
        sizeButton.hidden = !canGrow;
        zoomed.classList.toggle("image-zoom__image--can-grow", canGrow);
    }

    function setActual(actual, fx, fy) {
        dialog.classList.toggle("image-zoom--actual", actual);
        sizeButton.setAttribute("aria-pressed", actual ? "true" : "false");
        if (actual) {
            // Keep the point that was clicked (or the centre) in view.
            stage.tabIndex = 0;
            stage.scrollLeft = zoomed.offsetLeft + fx * zoomed.offsetWidth - stage.clientWidth / 2;
            stage.scrollTop = zoomed.offsetTop + fy * zoomed.offsetHeight - stage.clientHeight / 2;
        } else {
            stage.removeAttribute("tabindex");
            stage.scrollLeft = 0;
            stage.scrollTop = 0;
            updateSizeButton();
        }
    }

    function open(image) {
        trigger = image;
        var alt = image.getAttribute("alt") || "";
        zoomed.alt = alt;
        dialog.setAttribute("aria-label", alt || fallbackLabel);
        sizeButton.hidden = true;
        setActual(false, 0.5, 0.5);
        zoomed.src = image.currentSrc || image.src;

        // Lock the page behind without moving it: keep the scrollbar's width.
        var scrollbar = window.innerWidth - root.clientWidth;
        root.classList.add("image-zoom-open");
        if (scrollbar > 0) {
            root.style.setProperty("--image-zoom-scrollbar", scrollbar + "px");
        }
        dialog.showModal();
        closeButton.focus({ preventScroll: true });
        if (zoomed.complete) {
            updateSizeButton();
        }
    }

    zoomed.addEventListener("load", updateSizeButton);
    window.addEventListener("resize", function () {
        if (dialog.open) {
            updateSizeButton();
        }
    });

    dialog.addEventListener("close", function () {
        root.classList.remove("image-zoom-open");
        root.style.removeProperty("--image-zoom-scrollbar");
        zoomed.removeAttribute("src");
        if (trigger) {
            trigger.focus({ preventScroll: true });
            trigger = null;
        }
    });

    // Keep Tab inside the dialog (a native modal would let it go to the
    // browser's address bar).
    dialog.addEventListener("keydown", function (event) {
        if (event.key !== "Tab") {
            return;
        }
        var focusable = [stage, sizeButton, closeButton].filter(function (element) {
            return !element.hidden && element.tabIndex >= 0;
        });
        var index = focusable.indexOf(document.activeElement);
        var next = index + (event.shiftKey ? -1 : 1);
        event.preventDefault();
        focusable[(next + focusable.length) % focusable.length].focus();
    });

    closeButton.addEventListener("click", function () {
        dialog.close();
    });

    sizeButton.addEventListener("click", function () {
        setActual(!isActual(), 0.5, 0.5);
    });

    // A click on the image switches between fitted and actual size; a click
    // anywhere else that is not a button (the dark area) closes the dialog.
    dialog.addEventListener("click", function (event) {
        if (event.target === zoomed) {
            if (isActual() || !sizeButton.hidden) {
                var box = zoomed.getBoundingClientRect();
                setActual(!isActual(), (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
            }
            return;
        }
        if (!event.target.closest("button")) {
            dialog.close();
        }
    });

    Array.prototype.forEach.call(images, function (image) {
        if (image.closest("a")) {
            return; // A linked image keeps its link.
        }
        image.tabIndex = 0;
        image.setAttribute("role", "button");
        image.setAttribute("aria-haspopup", "dialog");
        image.setAttribute("aria-describedby", "image-zoom-hint");
        image.addEventListener("click", function () {
            open(image);
        });
        image.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open(image);
            }
        });
    });
})();
