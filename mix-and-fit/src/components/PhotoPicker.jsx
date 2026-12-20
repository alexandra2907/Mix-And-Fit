import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_OPTIONS,
  STYLES,
  ensureCutout,
  modelWasLoadedBefore,
  prepareSource,
  renderPhoto,
} from "../photoProcessing";

const MAX_MB = 5;
const PREFS_KEY = "mixfit-photo-prefs";

function readPrefs() {
  const defaults = {
    useCutout: DEFAULT_OPTIONS.useCutout,
    style: DEFAULT_OPTIONS.style,
    enhance: DEFAULT_OPTIONS.enhance,
  };
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(PREFS_KEY)) || {}) };
  } catch {
    return defaults;
  }
}

function writePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // the choice only lasts for this visit
  }
}

function reasonOf(err) {
  return err && err.message ? err.message : "unknown error";
}

function PhotoPicker({ file, onChange, onError }) {
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const renderToken = useRef(0);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [prefs, setPrefs] = useState(readPrefs);
  const [source, setSource] = useState(null);
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [editing, setEditing] = useState(false);
  const [working, setWorking] = useState(false);
  const [firstTime, setFirstTime] = useState(false);
  const [progress, setProgress] = useState(0);

  // Preview of the current result
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // When the form is cleared from outside, forget results that are still being prepared
  useEffect(() => {
    if (!file) renderToken.current += 1;
  }, [file]);

  // Show the live camera picture once the video element exists
  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOpen]);

  // Switch the camera off when leaving the page
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  function togglePref(event) {
    const next = { ...prefs, useCutout: event.target.checked };
    setPrefs(next);
    writePrefs(next);
  }

  async function showResult(src, opts) {
    const token = ++renderToken.current;
    const result = await renderPhoto(src, opts);
    if (token === renderToken.current) onChange(result);
  }

  async function accept(chosen) {
    onError("");
    if (!chosen) return;
    if (!chosen.type.startsWith("image/")) {
      onError("Please choose an image file.");
      return;
    }
    if (chosen.size > MAX_MB * 1024 * 1024) {
      onError("The photo is too big (maximum " + MAX_MB + " MB).");
      return;
    }

    setWorking(true);
    setProgress(0);
    try {
      let nextSource = await prepareSource(chosen);
      let nextOptions = { ...DEFAULT_OPTIONS, ...prefs };
      if (nextOptions.useCutout) {
        setFirstTime(!modelWasLoadedBefore());
        try {
          nextSource = await ensureCutout(nextSource, setProgress);
        } catch (err) {
          console.error("Background removal failed:", err);
          onError(
            "Could not remove the background (" + reasonOf(err) + "), so the original photo is used."
          );
          nextOptions = { ...nextOptions, useCutout: false };
        }
      }
      setSource(nextSource);
      setOptions(nextOptions);
      await showResult(nextSource, nextOptions);
    } catch (err) {
      console.error("Could not process the photo:", err);
      onError("Could not read this photo (" + reasonOf(err) + ").");
    } finally {
      setWorking(false);
    }
  }

  async function changeOption(patch) {
    if (!source) return;
    let next = { ...options, ...patch };
    let src = source;

    if (next.useCutout && !source.cutout) {
      setWorking(true);
      setProgress(0);
      setFirstTime(!modelWasLoadedBefore());
      try {
        src = await ensureCutout(source, setProgress);
        setSource(src);
      } catch (err) {
        console.error("Background removal failed:", err);
        onError(
          "Could not remove the background (" + reasonOf(err) + "), so the original photo is used."
        );
        next = { ...next, useCutout: false };
      } finally {
        setWorking(false);
      }
    }

    setOptions(next);
    if (patch.useCutout !== undefined || patch.style !== undefined || patch.enhance !== undefined) {
      const saved = { useCutout: next.useCutout, style: next.style, enhance: next.enhance };
      setPrefs(saved);
      writePrefs(saved);
    }
    try {
      await showResult(src, next);
    } catch (err) {
      console.error("Could not update the photo:", err);
      onError("Could not update the photo (" + reasonOf(err) + ").");
    }
  }

  function rotate(step) {
    changeOption({ rotation: (options.rotation + step + 360) % 360 });
  }

  function removePhoto() {
    renderToken.current += 1;
    setSource(null);
    setEditing(false);
    onChange(null);
  }

  function handleInput(event) {
    accept(event.target.files[0]);
    event.target.value = "";
  }

  async function openCamera() {
    onError("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError("The camera is not available here. Use Choose file instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      onError("Could not open the camera. Check that you allowed camera access.");
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  function takeSnapshot() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      onError("The camera is not ready yet, try again in a second.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          onError("Could not take the photo.");
          return;
        }
        const photo = new File([blob], "camera-photo.jpg", { type: "image/jpeg" });
        accept(photo);
        stopCamera();
      },
      "image/jpeg",
      0.9
    );
  }

  const active = file && source;

  return (
    <div>
      <label className="muted">Photo (optional, max {MAX_MB} MB)</label>

      <label className="check clean-option">
        <input type="checkbox" checked={prefs.useCutout} onChange={togglePref} />
        Remove the background and frame the item (recommended)
      </label>

      {cameraOpen ? (
        <div className="camera-box">
          <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
          <div className="camera-actions">
            <button type="button" onClick={takeSnapshot}>Capture</button>
            <button type="button" className="btn-ghost" onClick={stopCamera}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="photo-actions">
          <button
            type="button"
            className="btn-ghost btn-small"
            disabled={working}
            onClick={() => fileInputRef.current.click()}
          >
            Choose file
          </button>
          <button
            type="button"
            className="btn-ghost btn-small"
            disabled={working}
            onClick={() => cameraInputRef.current.click()}
          >
            Take photo (phone)
          </button>
          <button
            type="button"
            className="btn-ghost btn-small"
            disabled={working}
            onClick={openCamera}
          >
            Live camera
          </button>
        </div>
      )}

      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleInput} hidden />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleInput}
        hidden
      />

      {working && (
        <p className="muted">
          {firstTime
            ? "Preparing the photo cleaner for the first time (" +
              progress +
              "%). This download happens only once."
            : "Cleaning the background... " + progress + "%"}
        </p>
      )}

      {file && !working && (
        <div className="photo-preview">
          <img src={previewUrl} alt="Selected" onClick={() => setEditing(!editing)} />
          <div className="photo-preview-actions">
            <button
              type="button"
              className="btn-ghost btn-small"
              onClick={() => setEditing(!editing)}
            >
              {editing ? "Hide preview" : "Preview and edit"}
            </button>
            <button type="button" className="btn-ghost btn-small" onClick={removePhoto}>
              Remove photo
            </button>
          </div>
        </div>
      )}

      {active && editing && !working && (
        <div className="photo-editor">
          <img className="photo-editor-image" src={previewUrl} alt="Preview" />
          <div className="photo-editor-tools">
            <div className="row">
              <button type="button" className="btn-ghost btn-small" onClick={() => rotate(-90)}>
                Rotate left
              </button>
              <button type="button" className="btn-ghost btn-small" onClick={() => rotate(90)}>
                Rotate right
              </button>
              <button
                type="button"
                className="btn-ghost btn-small"
                onClick={() => changeOption({ flip: !options.flip })}
              >
                Mirror
              </button>
              <button
                type="button"
                className="btn-ghost btn-small"
                onClick={() => changeOption({ rotation: 0, flip: false })}
              >
                Reset
              </button>
            </div>

            <label className="check">
              <input
                type="checkbox"
                checked={options.useCutout}
                onChange={(e) => changeOption({ useCutout: e.target.checked })}
              />
              Remove the background
            </label>

            {options.useCutout && (
              <>
                <label className="field-label spaced">Look</label>
                <select
                  value={options.style}
                  onChange={(e) => changeOption({ style: e.target.value })}
                >
                  {STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </>
            )}

            <label className="check">
              <input
                type="checkbox"
                checked={options.enhance}
                onChange={(e) => changeOption({ enhance: e.target.checked })}
              />
              Enhance colors
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

export default PhotoPicker;