// Run with node scripts/test-survey-camera.mjs after installing Playwright Chromium and WebKit.
import { chromium, webkit, devices } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";

process.env.VITE_SUPABASE_URL = "https://test.invalid";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "test-only";
const server = await createServer({ plugins: [{
  name: "survey-camera-test",
  enforce: "pre",
  transform(_, id) {
    if (id.endsWith("/src/main.jsx")) return `
          import "/src/styles.css";
          import React from "react";
          import {createRoot} from "react-dom/client";
          import {MemoryRouter} from "react-router-dom";
          import {useAppStore} from "/src/store/useAppStore.js";
          import {SurveyCameraPage} from "/src/pages/SurveyCameraPage.jsx";
          import {localDatabaseService} from "/src/services/LocalDatabaseService.js";
          window.photos = () => localDatabaseService.listSurveyPhotos("tester");
          useAppStore.setState({user:{id:"tester"}});
          createRoot(document.getElementById("root")).render(React.createElement(MemoryRouter,null,React.createElement(SurveyCameraPage)));
        `;
  },
}], server: { host: "127.0.0.1", port: 5198 } });
await server.listen();
try {
  for (const [engine, profile] of [[chromium, "Pixel 7"], [webkit, "iPhone 13"]]) {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage(devices[profile]);
      page.setDefaultTimeout(8000);
      page.on("pageerror", e => console.error(e.message));

      await page.route("https://**", route => route.abort());
      await page.addInitScript(portrait => {
        window.events = [];
        window.deny = true;
        window.shared = [];
        Object.defineProperty(navigator, "share", {value: async ({files,text})=>shared.push([files[0].type,text ?? null])});
        Object.defineProperty(navigator, "canShare", {value: ()=>true});
        window.uploads = [];
        const original = window.fetch;
        window.fetch = async (url, opts) => {
          if (!String(url).startsWith("https://test.invalid")) return original(url, opts);
          uploads.push(String(url));
          throw new Error("Unexpected cloud request");
        };
        window.google = { maps: { geometry:{spherical:{}}, Map:class {}, Geocoder: class {
          geocode(_, cb) { cb([{formatted_address:"Survey Road, Gorakhpur, Uttar Pradesh, India"}], "OK"); }
        } } };
        Object.defineProperty(navigator, "geolocation", { value: {
          getCurrentPosition(ok, fail, options) {
            if (!options.enableHighAccuracy || window.deny) return fail({ code: 1 });
            ok({timestamp:Date.now(), coords:{latitude:26.75, longitude:83.34, accuracy:12}});
          },
        } });
        // Windows WebKit lacks canvas media streams. Feed canvas frames at the video boundary.
        if (portrait) {
          const proto = HTMLVideoElement.prototype;
          Object.defineProperties(proto, {
            srcObject: { writable:true, value:null },
            readyState: { get() { return this.srcObject ? 4 : 0; } },
            videoWidth: { get() { return this.srcObject?.frame.width; } },
            videoHeight: { get() { return this.srcObject?.frame.height; } },
          });
          proto.play = async () => {};
          const draw = CanvasRenderingContext2D.prototype.drawImage;
          CanvasRenderingContext2D.prototype.drawImage = function(source, ...args) {
            return draw.call(this, source instanceof HTMLVideoElement ? source.srcObject.frame : source, ...args);
          };
        }
        Object.defineProperty(navigator, "mediaDevices", { value: {
          async getUserMedia({video}) {
            const lens = video === true ? "permission" : video.facingMode.exact ?? video.facingMode.ideal;
            events.push([lens, Date.now()]);
            const canvas = document.createElement("canvas");
            canvas.width = portrait ? 720 : 1280;
            canvas.height = portrait ? 1280 : 720;
            const ctx = canvas.getContext("2d");
            const tracks = [{ readyState:"live", enabled:true, stop() { this.readyState = "ended"; } }];
            const stream = portrait ? {frame:canvas, getTracks:()=>tracks, getVideoTracks:()=>tracks} : canvas.captureStream(20);
            const track = stream.getVideoTracks()[0];
            track.getSettings = () => ({facingMode:lens, deviceId:window.same ? "same" : lens});
            const paint = () => {
              ctx.fillStyle = lens === "user" ? "#e23431" : "#1286ef";
              ctx.fillRect(0,0,canvas.width,canvas.height);
            };
            paint();
            const timer = setInterval(paint, 50);
            const stop = track.stop.bind(track);
            track.stop = () => { clearInterval(timer); events.push(["stop", Date.now()]); stop(); };
            return stream;
          },
        } });
      }, engine === webkit);
      await page.goto(server.resolvedUrls.local[0], {timeout:60000, waitUntil:'domcontentloaded'});
      const click = name => page.getByRole("button", {name, exact:true}).click();
      await page.getByText(/Allow location/).waitFor();
      await page.getByText("Camera ready").waitFor();
      await page.getByLabel("Site name").fill("Test field");
      await page.evaluate(() => { window.deny = false; window.same = true; });
      await click("Retry permissions");
      await page.getByText(/GPS ready/).waitFor();
      const snapshot = async name => {
        if (process.env.CAMERA_SCREENSHOTS) await page.screenshot({path:`tmp/${profile}-${name}.png`,scale:"css"});
      };
      await snapshot("menu");
      await click("Photo with Selfie");
      await click("Capture");
      await page.getByText(/Could not switch/).waitFor();
      await page.evaluate(() => { window.same = false; events.length = 0; });
      await click("Retry");
      await click("Capture");
      await page.getByRole("dialog").waitFor();
      const events = await page.evaluate(() => window.events);
      assert.deepEqual(events.map(e => e[0]), ["environment","stop","user","stop"]);
      assert.ok(events[2][1]-events[1][1] >= 880);
      assert.equal(await page.evaluate(async () => (await photos()).length), 0);
      await click("Retake");
      await click("Capture");
      await page.getByRole("dialog").waitFor();
      await click("WhatsApp");
      await page.getByLabel("Include Google Maps location").check();
      await snapshot("preview");
      await click("Other share");
      await click("Save to Gallery");
      await page.getByText("Saved to Gallery on this device.").waitFor();
      const result = await page.evaluate(async () => {
        const [photo] = await photos();
        const img = new Image();
        img.src = URL.createObjectURL(photo.blob);
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        ctx.drawImage(img,0,0);
        const pixel = (x,y) => [...ctx.getImageData(x,y,1,1).data];
        return {uploads, shared, type:photo.blob.type, meta:{...photo,blob:null}, rear:pixel(40,40),
          selfie:pixel(c.width-100,c.height-100), stamp:pixel(30,c.height-40)};
      });
      assert.deepEqual(result.uploads, []);
      assert.deepEqual(result.shared[0], ["image/jpeg",null]);
      assert.equal(result.shared[1][0], "image/jpeg");
      assert.ok(result.shared[1][1].includes("Test field\nSurvey Road"));
      assert.ok(result.shared[1][1].endsWith("https://www.google.com/maps/search/?api=1&query=26.750000%2C83.340000"));
      const {type,meta} = result;
      assert.deepEqual([type,meta.latitude,meta.accuracyM,meta.siteName,meta.address],
        ["image/jpeg",26.75,12,"Test field","Survey Road, Gorakhpur, Uttar Pradesh, India"]);
      assert.ok(result.rear[2]>200 && result.selfie[0]>180 && result.stamp[2]<150);
      await click("Single mode");
      await page.locator(".survey-coordinates").waitFor();
      await snapshot("single");
      await click("Full screen");
      await page.getByRole("button",{name:"Exit full screen"}).waitFor();
      await click("Exit full screen");
      await click("Switch camera");
      await click("Capture");
      await click("Save to Gallery");
      await click("Gallery");
      await page.getByText("2 photos on this device").waitFor();
      await page.getByRole("button",{name:"Preview photo"}).first().click();
      const shareMap = page.getByLabel("Include Google Maps location");
      assert.equal(await shareMap.isChecked(), false);
      await shareMap.check();
      await click("WhatsApp");
      assert.equal(await page.evaluate(()=>shared[2][1]),result.shared[1][1]);
      await click("Close preview");
      assert.deepEqual(await page.evaluate(()=>window.uploads), []);
      await click("Back");
      await click("Photo with Selfie");
      await click("Capture");
      await click("Close camera");
      await page.waitForTimeout(1100);
      assert.equal(await page.evaluate(()=>events.at(-1)[0]), "stop");
      console.log(profile, "passed");
    } catch (error) {
      for (const context of browser.contexts()) for (const page of context.pages()) console.error((await page.locator("body").innerText()).slice(-400));
      throw error;
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
