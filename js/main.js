/**
 * GushPrjct - Main JavaScript
 * All interactivity converted from React to vanilla JS
 * Handles: sticky header, navbar scroll, dropdowns, carousels,
 * stepper, FAQ accordion, and form interactions.
 */

(function () {
  "use strict";

  // =============================================
  // UTILITY FUNCTIONS
  // =============================================
  function toggleClass(el, cls) {
    if (!el) return;
    el.classList.toggle(cls);
  }
  function addClass(el, cls) {
    if (el) el.classList.add(cls);
  }
  function removeClass(el, cls) {
    if (el) el.classList.remove(cls);
  }
  function hasClass(el, cls) {
    return el ? el.classList.contains(cls) : false;
  }
  var raf = window.requestAnimationFrame
    ? window.requestAnimationFrame.bind(window)
    : function (cb) {
        return setTimeout(function () {
          cb(Date.now());
        }, 16);
      };
  var caf = window.cancelAnimationFrame
    ? window.cancelAnimationFrame.bind(window)
    : clearTimeout;

  function createRafThrottled(callback) {
    var ticking = false;
    return function () {
      if (ticking) return;
      ticking = true;
      raf(function () {
        callback();
        ticking = false;
      });
    };
  }

  function createAutoScroller(track, speedPxPerSecond) {
    if (!track || !speedPxPerSecond) {
      return {
        start: function () {},
        stop: function () {},
        nudge: function () {},
        destroy: function () {},
      };
    }

    var prefersReducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      return {
        start: function () {},
        stop: function () {},
        nudge: function (distance) {
          track.scrollBy({ left: distance || 0, behavior: "smooth" });
        },
        destroy: function () {},
      };
    }

    var rafId = null;
    var lastTimestamp = 0;
    var running = false;
    var hovering = false;
    var inViewport = true;
    var destroyed = false;
    var visibilityHandler = null;
    var hoverStartHandler = null;
    var hoverEndHandler = null;
    var resizeHandler = null;
    var loadHandler = null;
    var observer = null;
    var loopWidth = 0;

    function updateLoopWidth() {
      var totalWidth = track.scrollWidth;
      if (track.getAttribute("data-seamless-loop-ready") === "true") {
        loopWidth = totalWidth / 2;
      } else {
        loopWidth = Math.max(totalWidth - track.clientWidth, 0);
      }
      normalizeLoopPosition();
    }

    function normalizeLoopPosition() {
      if (loopWidth <= 0) return;
      while (track.scrollLeft >= loopWidth) {
        track.scrollLeft -= loopWidth;
      }
      while (track.scrollLeft < 0) {
        track.scrollLeft += loopWidth;
      }
    }

    function prepareSeamlessLoop() {
      if (track.getAttribute("data-seamless-loop-ready") === "true") {
        updateLoopWidth();
        return;
      }

      var originals = Array.prototype.slice.call(track.children || []);
      if (originals.length < 2) {
        updateLoopWidth();
        return;
      }

      var fragment = document.createDocumentFragment();
      originals.forEach(function (item) {
        var clone = item.cloneNode(true);
        clone.setAttribute("aria-hidden", "true");
        clone.classList.add("is-carousel-clone");
        if (clone.id) clone.removeAttribute("id");
        clone.querySelectorAll("[id]").forEach(function (el) {
          el.removeAttribute("id");
        });
        clone
          .querySelectorAll("a,button,input,select,textarea,[tabindex]")
          .forEach(function (el) {
            el.setAttribute("tabindex", "-1");
            el.setAttribute("aria-hidden", "true");
          });
        fragment.appendChild(clone);
      });

      track.appendChild(fragment);
      track.setAttribute("data-seamless-loop-ready", "true");
      updateLoopWidth();
    }

    function tick(timestamp) {
      if (!running || destroyed) return;
      if (!lastTimestamp) lastTimestamp = timestamp;
      var deltaSeconds = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;
      if (loopWidth > 0) {
        track.scrollLeft += speedPxPerSecond * deltaSeconds;
        normalizeLoopPosition();
      }

      rafId = raf(tick);
    }

    function canRun() {
      return !destroyed && !document.hidden && !hovering && inViewport;
    }

    function start() {
      if (running || !canRun()) return;
      running = true;
      lastTimestamp = 0;
      rafId = raf(tick);
    }

    function stop() {
      running = false;
      lastTimestamp = 0;
      if (rafId !== null) {
        caf(rafId);
        rafId = null;
      }
    }
    function nudge(distance) {
      var moveBy = Number(distance) || 0;
      if (!moveBy) return;
      if (loopWidth > 0 && moveBy < 0 && track.scrollLeft <= 1) {
        track.scrollLeft += loopWidth;
      }
      normalizeLoopPosition();
      track.scrollBy({ left: moveBy, behavior: "smooth" });
    }

    visibilityHandler = function () {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener("visibilitychange", visibilityHandler);

    hoverStartHandler = function () {
      hovering = true;
      stop();
    };
    hoverEndHandler = function () {
      hovering = false;
      start();
    };
    track.addEventListener("mouseenter", hoverStartHandler);
    track.addEventListener("mouseleave", hoverEndHandler);
    track.addEventListener("touchstart", hoverStartHandler, { passive: true });
    track.addEventListener("touchend", hoverEndHandler, { passive: true });

    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        function (entries) {
          if (!entries || !entries.length) return;
          inViewport = !!entries[0].isIntersecting;
          if (inViewport) start();
          else stop();
        },
        { threshold: 0.1 },
      );
      observer.observe(track);
    }
    resizeHandler = createRafThrottled(updateLoopWidth);
    window.addEventListener("resize", resizeHandler, { passive: true });
    loadHandler = createRafThrottled(updateLoopWidth);
    window.addEventListener("load", loadHandler);

    prepareSeamlessLoop();
    updateLoopWidth();

    start();

    return {
      start: start,
      stop: stop,
      nudge: nudge,
      destroy: function () {
        destroyed = true;
        stop();
        document.removeEventListener("visibilitychange", visibilityHandler);
        track.removeEventListener("mouseenter", hoverStartHandler);
        track.removeEventListener("mouseleave", hoverEndHandler);
        track.removeEventListener("touchstart", hoverStartHandler);
        track.removeEventListener("touchend", hoverEndHandler);
        window.removeEventListener("resize", resizeHandler);
        window.removeEventListener("load", loadHandler);
        if (observer) observer.disconnect();
      },
    };
  }

  // =============================================
  // STICKY HEADER + NAVBAR SCROLL (throttled)
  // =============================================
  (function () {
    var stickyHeader = document.getElementById("stickyHeader");
    var navbar = document.getElementById("navbar");
    if (!stickyHeader && !navbar) return;

    var lastScrollY = window.scrollY || window.pageYOffset || 0;
    var FIRST_FOLD = 500;

    var onScroll = createRafThrottled(function () {
      var currentScrollY = window.scrollY || window.pageYOffset || 0;
      var scrollingDown = currentScrollY > lastScrollY;

      if (stickyHeader) {
        if (currentScrollY > FIRST_FOLD && scrollingDown) {
          addClass(stickyHeader, "sticky-header--visible");
        } else {
          removeClass(stickyHeader, "sticky-header--visible");
        }
      }

      if (navbar) {
        if (currentScrollY > 80 && scrollingDown) {
          addClass(navbar, "navbar--hidden");
        } else {
          removeClass(navbar, "navbar--hidden");
        }
      }

      lastScrollY = currentScrollY;
    });

    window.addEventListener("scroll", onScroll, { passive: true });
  })();

  // ================== NAVBAR DROPDOWN (DESKTOP) ==================
  (function () {
    var btn = document.getElementById("navDropdownBtn");
    var menu = document.getElementById("navDropdownMenu");
    var chevron = document.getElementById("navChevron");
    if (!btn || !menu) return;
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleClass(menu, "hidden");
      toggleClass(chevron, "navbar__chevron--open");
    });
    document.addEventListener("click", function (e) {
      if (!menu.contains(e.target) && !btn.contains(e.target)) {
        addClass(menu, "hidden");
        removeClass(chevron, "navbar__chevron--open");
      }
    });
  })();

  // ================== MOBILE MENU ==================
  (function () {
    var mobileBtn = document.getElementById("mobileMenuBtn");
    var mobileMenu = document.getElementById("mobileMenu");
    if (!mobileBtn || !mobileMenu) return;
    mobileBtn.addEventListener("click", function () {
      toggleClass(mobileMenu, "hidden");
      var expanded = mobileBtn.getAttribute("aria-expanded") === "true";
      mobileBtn.setAttribute("aria-expanded", String(!expanded));
    });
  })();

  // ================== MOBILE DROPDOWN ==================
  (function () {
    var btn = document.getElementById("mobileDropdownBtn");
    var menu = document.getElementById("mobileDropdownMenu");
    var chevron = document.getElementById("mobileChevron");
    if (!btn || !menu) return;
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleClass(menu, "hidden");
      toggleClass(chevron, "navbar__chevron--open");
    });
    document.addEventListener("click", function (e) {
      if (!menu.contains(e.target) && !btn.contains(e.target)) {
        addClass(menu, "hidden");
        removeClass(chevron, "navbar__chevron--open");
      }
    });
  })();

  // ================== HERO CAROUSEL ==================
  (function () {
    var images = [
      "assets/images/img1.jpg",
      "assets/images/img2.jpg",
      "assets/images/img3.jpg",
      "assets/images/img4.jpg",
      "assets/images/img5.jpg",
      "assets/images/img6.jpg",
      "assets/images/img7.jpg",
    ];
    var current = 0;
    var mainImg = document.getElementById("heroMainImg");
    var thumbsContainer = document.getElementById("heroThumbs");
    var prevBtn = document.getElementById("heroPrev");
    var nextBtn = document.getElementById("heroNext");
    if (!mainImg) return;

    function updateThumbActive() {
      if (!thumbsContainer) return;
      var thumbs = thumbsContainer.querySelectorAll(".hero__thumb");
      thumbs.forEach(function (thumb, i) {
        if (i === current) addClass(thumb, "hero__thumb--active");
        else removeClass(thumb, "hero__thumb--active");
      });
    }

    function showImage(index) {
      current = index;
      if (current < 0) current = images.length - 1;
      if (current >= images.length) current = 0;
      mainImg.src = images[current];
      updateThumbActive();
      var thumb = thumbsContainer ? thumbsContainer.children[current] : null;
      if (thumb && thumbsContainer) {
        thumb.scrollIntoView({
          behavior: "smooth",
          inline: "center",
          block: "nearest",
        });
      }
    }

    if (prevBtn)
      prevBtn.addEventListener("click", function () {
        showImage(current - 1);
      });
    if (nextBtn)
      nextBtn.addEventListener("click", function () {
        showImage(current + 1);
      });

    if (thumbsContainer) {
      thumbsContainer
        .querySelectorAll(".hero__thumb")
        .forEach(function (thumb) {
          thumb.addEventListener("click", function () {
            var idx = parseInt(this.getAttribute("data-index"), 10);
            showImage(idx);
          });
        });
    }
  })();

  function createAutoScroller(track, speed) {
    let animationFrame;
    let isRunning = true;

    speed = speed || 1;

    function scroll() {
      if (!isRunning) return;

      track.scrollLeft += speed;

      // Infinite loop
      if (track.scrollLeft >= track.scrollWidth - track.clientWidth) {
        track.scrollLeft = 0;
      }

      animationFrame = requestAnimationFrame(scroll);
    }

    function start() {
      if (!isRunning) {
        isRunning = true;
        scroll();
      }
    }

    function stop() {
      isRunning = false;

      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }
    }

    function nudge(amount) {
      track.scrollLeft += amount;
    }

    function destroy() {
      stop();
    }

    // START IMMEDIATELY
    scroll();

    return {
      start,
      stop,
      nudge,
      destroy,
    };
  }

  // ================== APPLICATIONS AUTO-SCROLL ==================
  (function () {
    var track = document.getElementById("appTrack");
    var prevBtn = document.getElementById("appPrev");
    var nextBtn = document.getElementById("appNext");

    if (!track) return;

    var scroller = createAutoScroller(track, 0.7);

    var resumeTimer = null;

    function scheduleResume() {
      if (resumeTimer) clearTimeout(resumeTimer);

      resumeTimer = setTimeout(function () {
        scroller.start();
      }, 1800);
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        scroller.stop();
        scroller.nudge(-420);
        scheduleResume();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        scroller.stop();
        scroller.nudge(420);
        scheduleResume();
      });
    }

    window.addEventListener("beforeunload", function () {
      if (resumeTimer) clearTimeout(resumeTimer);

      scroller.destroy();
    });
  })();

(function () {

  /* ================= DATA ================= */
  var stepsData = [
    {
      title: "Raw Material",
      image: "assets/images/img1.jpg",
      heading: "High-Grade Raw Material Selection",
      subheading:
        "Vacuum sizing tanks ensure precise outer diameter while internal pressure maintains perfect roundness and wall thickness uniformity.",
      points: [
        "PE100 grade material",
        "Optimal molecular weight distribution",
        "Strict quality-tested polymer compounds",
      ],
    },
    {
      title: "Extrusion",
      image: "assets/images/img2.jpg",
      heading: "Advanced Extrusion Technology",
      subheading:
        "Precision-controlled extrusion systems deliver uniform melt flow and superior pipe consistency for high-performance applications.",
      points: [
        "Uniform wall thickness",
        "Automated temperature control",
        "High-speed continuous production",
      ],
    },
    {
      title: "Cooling",
      image: "assets/images/img3.jpg",
      heading: "Efficient Cooling Process",
      subheading:
        "Multi-stage cooling tanks stabilize pipe dimensions while preventing deformation and maintaining structural integrity.",
      points: [
        "Rapid temperature stabilization",
        "Enhanced dimensional accuracy",
        "Reduced internal stress formation",
      ],
    },
    {
      title: "Sizing",
      image: "assets/images/img4.jpg",
      heading: "Precision Pipe Sizing",
      subheading:
        "Advanced calibration systems ensure every pipe meets exact dimensional tolerances for reliable installation and long-term performance.",
      points: [
        "Consistent diameter accuracy",
        "Smooth surface finishing",
        "Automated calibration systems",
      ],
    },
    {
      title: "Quality Control",
      image: "assets/images/img5.jpg",
      heading: "Comprehensive Quality Assurance",
      subheading:
        "Every production batch undergoes rigorous testing to ensure durability, pressure resistance, and compliance with global standards.",
      points: [
        "Hydrostatic pressure testing",
        "Dimensional inspection",
        "International standards compliance",
      ],
    },
    {
      title: "Marking",
      image: "assets/images/img6.jpg",
      heading: "Automated Product Marking",
      subheading:
        "Clear and durable markings provide essential product identification, manufacturing details, and traceability information.",
      points: [
        "Permanent identification printing",
        "Batch traceability support",
        "High-speed marking systems",
      ],
    },
    {
      title: "Cutting",
      image: "assets/images/img7.jpg",
      heading: "Accurate Pipe Cutting",
      subheading:
        "Automated cutting units ensure smooth and precise pipe lengths tailored to customer and industrial requirements.",
      points: [
        "Precision length control",
        "Smooth edge finishing",
        "Automated synchronized cutting",
      ],
    },
  ];

  /* ================= CORE ================= */
  var active = 0;

  var stepper = document.getElementById("stepper");
  var dot = document.getElementById("stepDot");

  var heading = document.getElementById("stepsHeading");
  var subheading = document.getElementById("stepsSubheading");
  var list = document.getElementById("stepsList");
  var img = document.getElementById("stepsImage");
  var textContainer = document.getElementById("stepsText");

  var mobilePill = document.getElementById("stepsMobilePill");
  var mobileCounter = document.getElementById("stepsCounter");
  var prevBtn = document.getElementById("prevStepBtn");
  var nextBtn = document.getElementById("nextStepBtn");

  if (!stepper) return;

  var buttons = stepper.querySelectorAll("button[data-step]");

  /* ================= DOT ================= */
  function updateDot() {
    if (!dot) return;

    requestAnimationFrame(function () {
      var current = buttons[active];
      if (!current) return;

      var containerRect = stepper.getBoundingClientRect();
      var btnRect = current.getBoundingClientRect();

      var left =
        btnRect.left - containerRect.left + btnRect.width / 2;

      dot.style.left = left + "px";
    });
  }

  /* ================= MOBILE ================= */
  function updateMobileUI(data) {
    if (mobilePill) {
      mobilePill.textContent = data.title;
    }

    if (mobileCounter) {
      mobileCounter.textContent =
        "Step " + (active + 1) + " / " + stepsData.length;
    }
  }

  /* ================= ANIMATION ================= */
  function animateSwap(callback) {
    if (textContainer) {
      textContainer.classList.remove("animate-fadeSmooth");
      void textContainer.offsetWidth;
    }

    if (img) {
      img.classList.remove("animate-imageSmooth");
      void img.offsetWidth;
    }

    requestAnimationFrame(function () {
      callback();

      if (textContainer) {
        textContainer.classList.add("animate-fadeSmooth");
      }

      if (img) {
        img.classList.add("animate-imageSmooth");
      }
    });
  }

  /* ================= UPDATE STEP (FIXED CORE) ================= */
  function updateStep(index) {
    active = index;
    var data = stepsData[active];

    // buttons
    buttons.forEach(function (btn) {
      btn.classList.remove("steps__btn--active");
    });

    var activeBtn = stepper.querySelector(
      'button[data-step="' + active + '"]'
    );

    if (activeBtn) {
      activeBtn.classList.add("steps__btn--active");
    }

    updateDot();
    updateMobileUI(data);

    animateSwap(function () {

      if (heading) heading.textContent = data.heading;
      if (subheading) subheading.textContent = data.subheading;

      if (list) {
        list.innerHTML = "";

        var fragment = document.createDocumentFragment();

        data.points.forEach(function (pt) {
          var li = document.createElement("li");
          li.className = "steps__list-item";

          var dotEl = document.createElement("span");
          dotEl.className = "steps__list-dot";
          dotEl.innerHTML = "&#10003;";

          var textEl = document.createElement("span");
          textEl.className = "steps__list-text";
          textEl.textContent = pt;

          li.appendChild(dotEl);
          li.appendChild(textEl);
          fragment.appendChild(li);
        });

        list.appendChild(fragment);
      }

      if (img) {
        img.src = data.image;
      }
    });
  }

  /* ================= EVENTS ================= */
  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      updateStep(parseInt(this.getAttribute("data-step"), 10));
    });
  });

  if (prevBtn) {
    prevBtn.addEventListener("click", function () {
      updateStep((active - 1 + stepsData.length) % stepsData.length);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      updateStep((active + 1) % stepsData.length);
    });
  }

  /* ================= AUTO ================= */
  var autoSlide = setInterval(function () {
    updateStep((active + 1) % stepsData.length);
  }, 5000);

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) clearInterval(autoSlide);
  });

  window.addEventListener("resize", function () {
    updateDot();
  });

  /* ================= INIT ================= */
  updateStep(0);
  updateDot();

})();
  // ================== REVIEWS AUTO-SCROLL ==================

  (function () {
    var track = document.getElementById("reviewsTrack");

    if (!track) return;

    // DUPLICATE CARDS FOR SEAMLESS LOOP
    track.innerHTML += track.innerHTML;

    var speed = 0.7;
    var animationFrame;

    function autoScroll() {
      track.scrollLeft += speed;

      // SEAMLESS RESET
      if (track.scrollLeft >= track.scrollWidth / 2) {
        track.scrollLeft = 0;
      }

      animationFrame = requestAnimationFrame(autoScroll);
    }

    autoScroll();

    window.addEventListener("beforeunload", function () {
      cancelAnimationFrame(animationFrame);
    });
  })();

  // ================== FAQ ACCORDION ==================
  (function () {
    var faqItems = document.querySelectorAll("[data-faq]");
    var openIndex = 0;

    faqItems.forEach(function (item) {
      item.addEventListener("click", function () {
        var index = parseInt(this.getAttribute("data-faq"), 10);
        var ans = document.getElementById("faqAns" + index);
        var btn = document.getElementById("faqBtn" + index);

        if (openIndex === index) {
          // close current
          if (ans) {
            removeClass(ans, "faq__answer--open");
            addClass(ans, "faq__answer--closed");
          }
          if (btn) removeClass(btn, "faq__icon-btn--open");
          openIndex = null;
        } else {
          // close previous
          if (openIndex !== null) {
            var prevAns = document.getElementById("faqAns" + openIndex);
            var prevBtn = document.getElementById("faqBtn" + openIndex);
            if (prevAns) {
              removeClass(prevAns, "faq__answer--open");
              addClass(prevAns, "faq__answer--closed");
            }
            if (prevBtn) removeClass(prevBtn, "faq__icon-btn--open");
          }
          // open new
          if (ans) {
            removeClass(ans, "faq__answer--closed");
            addClass(ans, "faq__answer--open");
          }
          if (btn) addClass(btn, "faq__icon-btn--open");
          openIndex = index;
        }
      });
    });
  })();

  // ================== CONTACT COUNTRY DROPDOWN ==================
  (function () {
    var countryBtn = document.getElementById("countryBtn");
    var countryMenu = document.getElementById("countryMenu");
    var countryLabel = document.getElementById("countryLabel");
    if (!countryBtn || !countryMenu) return;

    countryBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleClass(countryMenu, "hidden");
    });

    countryMenu
      .querySelectorAll(".contact__country-item")
      .forEach(function (item) {
        item.addEventListener("click", function () {
          var code = this.getAttribute("data-code");
          var flag = this.getAttribute("data-flag");
          if (countryLabel) {
            countryLabel.innerHTML = "<span>" + flag + "</span> " + code;
          }
          addClass(countryMenu, "hidden");
        });
      });

    document.addEventListener("click", function (e) {
      if (!countryMenu.contains(e.target) && !countryBtn.contains(e.target)) {
        addClass(countryMenu, "hidden");
      }
    });
  })();
})();
