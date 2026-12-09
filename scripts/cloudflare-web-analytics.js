(() => {
    const publicOrigin = "https://mohammedbou-alt.github.io";
    const home = location.pathname === "/" || location.pathname === "/index.html";
    const blog = /^\/blog(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?\/$/.test(location.pathname);
    const architecture = ["/projects/proxmox-infrastructure/", "/projects/cisco-packet-tracer/"].includes(location.pathname);
    if (location.origin !== publicOrigin || !(home || blog || architecture) || window.top !== window.self) return;

    const beaconUrl = "https://static.cloudflareinsights.com/beacon.min.js";
    if (document.querySelector('script[data-cf-beacon], script[src="' + beaconUrl + '"]')) return;

    // Cloudflare issues this public site identifier for its browser snippet.
    const beacon = document.createElement("script");
    beacon.type = "module";
    beacon.src = beaconUrl;
    beacon.setAttribute("data-cf-beacon", '{"token": "85beab346f8349d09f16acfb0de1b29e"}');
    document.head.append(beacon);
})();
