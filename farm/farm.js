"use strict";
(() => {
  // Existing site beacon only. Do not report review/loopback sessions.
  if (location.hostname === "jovey.co" && !document.querySelector('meta[name="robots"][content*="noindex"]')) {
    const beacon = document.createElement("script");
    beacon.src = "/analytics.js";
    document.head.append(beacon);
  }
  const finder = document.querySelector("#finder");
  if (finder) {
    const cards = Array.from(document.querySelectorAll("[data-search]"));
    const fold = value => value.normalize("NFC").toLowerCase();
    const field = finder.querySelector("input");
    const filters = Array.from(finder.querySelectorAll("[data-language]"));
    const status = document.querySelector('[role="status"]');
    let selected = finder.querySelector("[aria-pressed=true]")?.dataset.language || "";
    function filter() {
      const terms = fold(field.value.trim()).split(/\s+/);
      cards.forEach(card => {
        const editions = Array.from(card.querySelectorAll(".edition"));
        const current = selected ? editions.find(edition => edition.lang === selected) : editions[0];
        editions.forEach(edition => { edition.hidden = edition !== current; });
        card.hidden = !current || !terms.every(t => fold(card.dataset.search).includes(t));
      });
      status.hidden = cards.some(card => !card.hidden);
    }
    filters.forEach(btn => btn.addEventListener("click", () => {
      selected = btn.dataset.language;
      filters.forEach(other => {
        other.classList.toggle("active", other === btn);
        other.setAttribute("aria-pressed", String(other === btn));
      });
      filter();
    }));
    field.addEventListener("input", filter);
    finder.hidden = false;
    filter();
  }
  // Ephemeral DOM events only. No collector, cookie or persistent identifier.
  function signal(name, element, placement, destination) {
    const episode = element.closest("[data-episode]").dataset.episode;
    const locale = element.closest("[lang]").lang;
    document.dispatchEvent(new CustomEvent("farm:" + name, {detail: {episode, locale, placement, destination}}));
  }
  document.querySelectorAll("a[data-placement]").forEach(a => {
    a.addEventListener("click", () => signal("watch", a, a.dataset.placement, a.href));
  });
  // Load a single player on demand. Do not count Short playback as a full-film start.
  let closeActive = null;
  let apiRequested = false;
  let filmStarted = false;
  function measureFilm(frame, destination) {
    const bind = () => {
      if (!frame.isConnected || filmStarted) return;
      new window.YT.Player(frame, {events: {onStateChange(e) {
        if (!filmStarted && frame.isConnected && e.data === window.YT.PlayerState.PLAYING) {
          filmStarted = true;
          signal("play", frame, "embed", destination);
        }
      }}});
    };
    if (window.YT?.Player) return bind();
    window.onYouTubeIframeAPIReady = bind;
    if (apiRequested) return;
    apiRequested = true;
    const api = document.createElement("script");
    api.src = "https://www.youtube.com/iframe_api";
    document.head.append(api);
  }

  document.querySelectorAll("button[data-video]").forEach(button => {
    const card = button.closest(".short-card");
    const screen = card ? card.querySelector(".short-screen") : button.parentElement;
    const label = button.textContent;
    const id = button.dataset.video;
    if (!/^[-_a-zA-Z0-9]{11}$/.test(id)) return;
    button.hidden = false;
    button.addEventListener("click", () => {
      const closing = button.getAttribute("aria-expanded") === "true";
      closeActive?.();
      if (closing) return;
      const frame = document.createElement("iframe");
      const destination = "https://www.youtube-nocookie.com/embed/" + id;
      const params = new URLSearchParams({playsinline:"1",hl:document.documentElement.lang});
      if (!card) params.set("enablejsapi", "1");
      if (location.protocol === "https:") params.set("origin", location.origin);
      frame.src = destination + "?" + params;
      frame.title = (card ? card.querySelector(".short") : document.querySelector("h1")).textContent.trim();
      frame.allowFullscreen = true;
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      if (card) {
        button.textContent = button.dataset.close;
        button.setAttribute("aria-expanded","true");
        screen.hidden = false;
      } else {
        button.hidden = true;
        screen.querySelector("img").hidden = true;
      }
      screen.append(frame);
      closeActive = () => {
        frame.remove();
        if (card) {
          button.textContent = label;
          button.setAttribute("aria-expanded","false");
          screen.hidden = true;
        } else {
          screen.querySelector("img").hidden = false;
          button.hidden = false;
        }
        closeActive = null;
      };
      frame.focus();
      if (!card) measureFilm(frame, destination);
    });
  });
})();
