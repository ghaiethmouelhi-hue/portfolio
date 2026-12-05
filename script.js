(function () {
  document.documentElement.classList.add("js");

  var yearNodes = document.querySelectorAll("[data-year]");
  var currentYear = String(new Date().getFullYear());
  yearNodes.forEach(function (node) {
    node.textContent = currentYear;
  });

  var menu = document.querySelector("details.menu");
  if (menu) {
    menu.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        menu.open = false;
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menu.open) {
        menu.open = false;
        var summary = menu.querySelector("summary");
        if (summary) summary.focus();
      }
    });
  }

  var revealNodes = document.querySelectorAll("[data-reveal]");
  if (revealNodes.length) {
    if ("IntersectionObserver" in window) {
      var revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.15, rootMargin: "0px 0px -10% 0px" }
      );
      revealNodes.forEach(function (node) {
        revealObserver.observe(node);
      });
    } else {
      revealNodes.forEach(function (node) {
        node.classList.add("is-visible");
      });
    }
  }

  var scene = document.querySelector("[data-scene]");
  if (!scene) return;

  var canvas = scene.querySelector("canvas");
  if (!canvas) return;

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var running = false;
  var paused = false;
  var disposed = false;
  var three = null;
  var renderer = null;
  var camera = null;
  var world = null;
  var frameId = null;

  function fail() {
    scene.classList.add("scene-failed");
  }

  function size() {
    var width = canvas.clientWidth || 1;
    var height = canvas.clientHeight || 1;
    if (camera) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    if (renderer) {
      renderer.setSize(width, height, false);
    }
  }

  function build() {
    var THREE = three;

    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: true
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    var width = canvas.clientWidth || 1;
    var height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);

    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0, 3.6);

    var sceneRoot = new THREE.Scene();
    world = new THREE.Group();
    sceneRoot.add(world);

    var coreGeometry = new THREE.IcosahedronGeometry(0.82, 1);
    var coreEdges = new THREE.EdgesGeometry(coreGeometry);
    var coreLines = new THREE.LineSegments(
      coreEdges,
      new THREE.LineBasicMaterial({ color: 0xb84a2f })
    );
    world.add(coreLines);

    var nodes = new THREE.Group();
    var nodeGeometry = new THREE.OctahedronGeometry(0.075, 0);
    var nodeEdges = new THREE.EdgesGeometry(nodeGeometry);
    var nodeMaterial = new THREE.LineBasicMaterial({ color: 0x56604a });
    var count = 9;
    for (var i = 0; i < count; i += 1) {
      var angle = (i / count) * Math.PI * 2;
      var radius = 1.18;
      var node = new THREE.LineSegments(nodeEdges, nodeMaterial);
      node.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle * 1.7) * 0.42,
        Math.sin(angle) * radius * 0.55
      );
      node.rotation.x = angle * 0.6;
      node.rotation.y = angle;
      nodes.add(node);
    }
    world.add(nodes);

    var pointCount = 280;
    var positions = new Float32Array(pointCount * 3);
    for (var p = 0; p < pointCount; p += 1) {
      var u = Math.random() * 2 - 1;
      var t = Math.random() * Math.PI * 2;
      var r = Math.cbrt(Math.random()) * 1.9;
      var s = Math.sqrt(1 - u * u);
      positions[p * 3] = Math.cos(t) * s * r;
      positions[p * 3 + 1] = u * r;
      positions[p * 3 + 2] = Math.sin(t) * s * r;
    }
    var pointGeometry = new THREE.BufferGeometry();
    pointGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    var points = new THREE.Points(
      pointGeometry,
      new THREE.PointsMaterial({
        color: 0x4a4a40,
        size: 0.016,
        transparent: true,
        opacity: 0.55,
        sizeAttenuation: true
      })
    );
    world.add(points);

    var spin = 0;
    function render() {
      spin += 0.0016;
      world.rotation.y = spin;
      world.rotation.x = Math.sin(spin * 0.6) * 0.14;
      nodes.rotation.y = -spin * 0.5;
      points.rotation.y = spin * 0.22;
      renderer.render(sceneRoot, camera);
    }

    function tick() {
      if (paused || disposed) {
        frameId = null;
        return;
      }
      render();
      frameId = window.requestAnimationFrame(tick);
    }

    function start() {
      if (running || disposed) return;
      running = true;
      paused = false;
      if (reducedMotion) {
        render();
        return;
      }
      tick();
    }

    function stop() {
      paused = true;
      running = false;
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
    }

    function onResize() {
      size();
      if (reducedMotion && renderer) {
        render();
      }
    }

    window.addEventListener("resize", onResize);

    if ("IntersectionObserver" in window) {
      var sceneObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              start();
            } else {
              stop();
            }
          });
        },
        { threshold: 0.05 }
      );
      sceneObserver.observe(scene);
    } else {
      start();
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    });

    var teardown = function () {
      disposed = true;
      stop();
      window.removeEventListener("resize", onResize);
      if (renderer) {
        renderer.dispose();
      }
    };
    window.addEventListener("pagehide", teardown, { once: true });

    render();
  }

  import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js")
    .then(function (module) {
      three = module;
      build();
    })
    .catch(function () {
      fail();
    });
})();
