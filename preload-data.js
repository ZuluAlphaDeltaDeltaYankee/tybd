const files = [["0",1347354],["1",1078962],["10",698612],["100",931471],["101",752783],["102",762188],["103",235955],["104",197283],["105",138205],["106",109445],["107",937246],["108",768036],["109",124596],["11",695865],["110",93686],["111",277338],["112",278060],["113",844884],["114",818260],["115",1769862],["116",1443282],["117",55058],["118",21867],["119",122336],["12",1607358],["120",93734],["121",251194],["122",226250],["123",1067160],["124",1040745],["125",1973702],["126",1612446],["127",54600],["128",21298],["129",121506],["13",1606039],["130",92740],["131",275044],["132",273018],["133",864600],["134",803884],["135",1802058],["136",1709360],["137",46144],["138",18496],["139",196762],["14",195766],["140",148264],["141",994154],["142",965421],["143",1906878],["144",1550796],["145",54522],["146",21851],["147",121794],["148",92684],["149",273960],["15",151225],["150",272611],["151",86037],["152",45359],["153",1412902],["154",1127217],["155",182361],["156",138017],["16",96817],["17",53302],["18",1350542],["19",1077644],["2",1397830],["20",182903],["203",16777216],["203.1",3377152],["205",7671808],["206",7060992],["207",156883],["208",282828],["21",137235],["217",326],["22",87142],["23",46058],["24",852286],["247",2048],["248",1137],["25",796867],["256",2191648],["257",611],["258",16777216],["258.1",16777216],["258.10",16777216],["258.11",16777216],["258.12",16777216],["258.13",16777216],["258.14",16777216],["258.15",16777216],["258.16",16777216],["258.17",16777216],["258.18",16777216],["258.19",16777216],["258.2",16777216],["258.20",16777216],["258.21",16777216],["258.22",16777216],["258.23",16777216],["258.24",16777216],["258.25",16777216],["258.26",16777216],["258.27",16777216],["258.28",14220347],["258.3",16777216],["258.4",16777216],["258.5",16777216],["258.6",16777216],["258.7",16777216],["258.8",16777216],["258.9",16777216],["259",16777216],["259.1",16777216],["259.10",16777216],["259.11",16777216],["259.12",16777216],["259.13",16777216],["259.14",16777216],["259.15",16683008],["259.2",16777216],["259.3",16777216],["259.4",16777216],["259.5",16777216],["259.6",16777216],["259.7",16777216],["259.8",16777216],["259.9",16777216],["26",1800160],["260",1376225],["261",16777216],["261.1",16777216],["261.2",16777216],["261.3",16777216],["261.4",16777216],["261.5",16777216],["261.6",16777216],["261.7",16777216],["261.8",524288],["27",1708152],["28",198096],["29",153012],["3",1115221],["30",867612],["31",849167],["32",1794084],["33",1464672],["34",121772],["35",92996],["36",271412],["37",271038],["38",919044],["39",900598],["4",916430],["40",3112111],["41",3319740],["42",232635],["43",192131],["44",136301],["45",105044],["46",930116],["47",728456],["48",122408],["49",93106],["5",4162630],["50",273264],["51",272642],["52",1357976],["53",1079456],["54",212807],["55",191720],["56",1571154],["57",1574376],["58",192475],["59",145599],["6",179133],["62",44624],["64",97152],["65",1247499],["66",1013225],["67",1362796],["68",1084720],["69",178359],["7",133103],["70",132409],["71",194675],["72",147983],["73",54678],["74",20713],["75",122446],["76",93180],["77",276960],["78",277191],["79",1336002],["8",87101],["80",1064925],["81",180785],["82",133671],["83",699044],["84",698472],["85",1607774],["86",1607286],["87",197122],["88",152909],["89",867828],["9",46010],["90",849919],["91",1792608],["92",1463878],["93",55154],["94",21905],["95",121054],["96",93128],["97",269628],["98",269024],["99",944460],["index.txt",21017]];
const CACHE_NAME = "tybd-data-v1";

export async function preloadData(loader) {
  if (!globalThis.caches) throw new Error("Browser storage is required to preload the game data.");
  const cache = await caches.open(CACHE_NAME);
  let next = 0, firstError = null;
  const controller = new AbortController();
  async function worker() {
    while (!controller.signal.aborted && next < files.length) {
      const [name, size] = files[next++];
      const url = new URL("./data/" + name, import.meta.url).href;
      const cached = await cache.match(url);
      if (cached && cached.headers.get("X-TYBD-Size") === String(size)) {
        loader.assetProgress(size, name, 0);
        continue;
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        if (controller.signal.aborted) return;
        let reader;
        try {
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
          reader = response.body.getReader();
          // Finish the network stream before Cache.put. A storage failure must not
          // leave a live response stream rejecting while another worker is aborted.
          const chunks = [];
          let offset = 0;
          while (true) {
            const {done, value} = await reader.read();
            if (done) break;
            if (offset + value.byteLength > size) throw new Error("File is larger than expected");
            chunks.push(value);
            loader.assetProgress(value.byteLength, name, offset);
            offset += value.byteLength;
          }
          if (offset !== size) throw new Error(`Incomplete download: ${offset} / ${size} bytes`);
          reader.releaseLock();
          reader = null;
          const headers = new Headers({"Content-Type": "application/octet-stream", "X-TYBD-Size": String(size)});
          await cache.put(url, new Response(new Blob(chunks), { headers }));
          break;
        } catch (error) {
          if (controller.signal.aborted) return;
          if (error.name === "QuotaExceededError") throw new Error("Not enough browser storage for the game data. Free space and reload.");
          if (attempt === 2) throw new Error(`Could not preload data/${name}: ${error.message || error}`);
        } finally {
          if (reader) {
            try { await reader.cancel(); } catch (_) {}
            try { reader.releaseLock(); } catch (_) {}
          }
        }
      }
    }
  }
  async function guardedWorker() {
    try { await worker(); }
    catch (error) {
      if (!firstError) {
        firstError = error;
        controller.abort(error);
      }
    }
  }
  // Wait for both workers to clean up, preserving the original failure rather
  // than exposing a second worker's cancellation as an unhandled AbortError.
  await Promise.allSettled([guardedWorker(), guardedWorker()]);
  if (firstError) throw firstError;
  return cache;
}
