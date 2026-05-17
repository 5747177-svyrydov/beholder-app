(() => {
  if (!window.WebcamDetectionDriver) {
    const fs = window.fs || require('fs');
    window.fs = fs;
    const Marker = require('./NativeDrivers/Utils/Marker.js');
    const Vec2 = require('./NativeDrivers/Utils/Vec2.js');

    let detectExePath = `./Native/LocalMarkerDetection/build/detectMarker${process.platform == 'win32' ? '.exe' : ''}`;
  if (IS_MAC_PROD) detectExePath = path.join(__dirname, `../../../Native/LocalMarkerDetection/build/detectMarker${process.platform == 'win32' ? '.exe' : ''}`);
  let detectImgPath = '../Native/LocalMarkerDetection/build/frame.jpg?';
  if (ELECTRON_ENV == 'PROD') detectImgPath = path.join(__dirname, '../../../Native/LocalMarkerDetection/build/frame.jpg?');

  const AXIS_VEC = new Vec2(1.0, 0);

  console.log(detectExePath);
  function WebcamDetectionDriver(cameraFeedChanges$) {
  // Marker stuff
  const markers = [];
  for (let i = 0; i < 1000; i++) {
    // We are keeping tabs on 1000 markers... should be fine since they are not present but...
    markers.push(new Marker(i));
  }

  let shouldFlip = 0;
  cameraFeedChanges$.subscribe({
    next: ({ type, value }) => {
      switch(type) {
        case 'camera-feed':
          detectThread.stdin.cork();
          detectThread.stdin.write(`10${value}0\r\n`);
          detectThread.stdin.uncork();
          break;
        case 'flip':
          shouldFlip = value;
          break;
      }
    },
  })

  // detection thread init
  if (!fs.existsSync(detectExePath)) {
    console.warn(`WebcamDetectionDriver: native detector not found at ${detectExePath}. Detection disabled.`);
    return xs.never();
  }

  let detectThread;
  try {
    detectThread = spawn(detectExePath);
  } catch (err) {
    console.error('WebcamDetectionDriver: failed to spawn detection process', err);
    return xs.never();
  }

  detectThread.stdin.setDefaultEncoding('utf-8');
  window.addEventListener("beforeunload", () => { detectThread.kill() });

  let prevDetectTime = Date.now();
  let detectFrameTime = 0;

  // runs detection every frame for now
  const detectionLoop = () => {
    const currTime = Date.now();
    const dt = currTime - prevDetectTime;
    prevDetectTime = currTime;

    detectFrameTime -= dt;

    if (detectFrameTime <= 0) {
      detectFrameTime = 1000 / 45; // Detection FPS HERE
      detectThread.stdin.cork();
      detectThread.stdin.write(`001${shouldFlip}\r\n`);
      detectThread.stdin.uncork();
    } else {
      requestAnimationFrame(detectionLoop);
    }
  }

  const detectedProducer = {
    start: function(listener) {
      let prevMarkerTime = Date.now();
      let stdoutBuffer = "";

      const updateMarkers = (detectedMarkers) => {
        const currTime = Date.now();
        const dt = currTime - prevMarkerTime;
        prevMarkerTime = currTime;
    
        // update relevant marker
        detectedMarkers.forEach((m) => {
          // calc the centerpoint
          let c0 = new Vec2(m.corners[0][0], m.corners[0][1]);
          let c1 = new Vec2(m.corners[1][0], m.corners[1][1]);
          let c2 = new Vec2(m.corners[2][0], m.corners[2][1]);
          let c3 = new Vec2(m.corners[3][0], m.corners[3][1]);
          let { x, y } = c0.add(c1).add(c2).add(c3).scale(0.25);
          let rotation = AXIS_VEC.angleBetween(c1.sub(c0)) + (Math.PI / 4);
          markers[m.id].update({ x, y, rotation, id: m.id, corners: m.corners });
        });

        markers.forEach((m) => m.updatePresence(dt));
        // runProgram(markers, dt); // Закомментировано, так как функция не определена
        listener.next(markers);
      }

      detectThread.stdout.on('data', (rawData) => {
        stdoutBuffer += rawData.toString();
        let newlineIndex;
        let needsNextFrame = false;

        while ((newlineIndex = stdoutBuffer.indexOf('\n')) !== -1) {
          const line = stdoutBuffer.substring(0, newlineIndex).trim();
          stdoutBuffer = stdoutBuffer.substring(newlineIndex + 1);

          if (!line || line[0] !== '{') {
            continue; // ignore empty lines and non-JSON output (e.g. OpenCV info)
          }

          try {
            const data = JSON.parse(line);

            if (document.querySelector('.detection-img') && data.type === 'img-done') {
                document.querySelector('.detection-img').src = `${detectImgPath}${Date.now()}`;
            }
            if (data.markers) {
              updateMarkers(data.markers);
              needsNextFrame = true;
            }
          } catch (error) {
            console.log("JSON parse error:", error, "Line:", line);
            needsNextFrame = true;
          }
        }
        
        if (needsNextFrame) {
          requestAnimationFrame(detectionLoop);
        }
      });

      // start the detection parade
      requestAnimationFrame(detectionLoop);
    },
  
    stop: function() {
      detectThread.kill();
    },
  };

  // runs on animation frame?
  const detection$ = xs.create(detectedProducer);
  return detection$;
}

  window.WebcamDetectionDriver = WebcamDetectionDriver;
}
})();
