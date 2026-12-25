    const GITHUB_DATA_URL = "https://raw.githubusercontent.com/profdetech/technohub-data/main/data.json";
    const GITHUB_CDN_URL = "https://cdn.jsdelivr.net/gh/profdetech/technohub-data@main/data.json";
    const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzxxXkyHCJra89L2ATsXcuqE-Cgb_K3bHmDm7d492CK22HsFtegn8YEi05Gc1pJFMHm/exec";
    const THEME_CONFIG = {
      OST: {
        code: "OST",
        shortLabel: "OST - Objets et systèmes techniques",
        badgeClass: "bg-sky-500/15 text-sky-400 border border-sky-400/30",
        accentBorder: "border-l-sky-500",
        activeBtnClass: "bg-sky-500 text-slate-950 border-sky-400 shadow-sm"
      },
      SFC: {
        code: "SFC",
        shortLabel: "SFC - Structure, fonctionnement, comportement",
        badgeClass: "bg-emerald-500/15 text-emerald-400 border border-emerald-400/30",
        accentBorder: "border-l-emerald-500",
        activeBtnClass: "bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm"
      },
      CCRI: {
        code: "CCRI",
        shortLabel: "CCRI - Création, conception, réalisation, innovations",
        badgeClass: "bg-violet-500/15 text-violet-400 border border-violet-400/30",
        accentBorder: "border-l-violet-500",
        activeBtnClass: "bg-violet-500 text-slate-950 border-violet-400 shadow-sm"
      },
      AUTRE: {
        code: "AUTRE",
        shortLabel: "Technologie - Cycle 4",
        badgeClass: "bg-slate-500/15 text-slate-300 border border-slate-400/30",
        accentBorder: "border-l-slate-500",
        activeBtnClass: "bg-slate-500 text-white border-slate-400 shadow-sm"
      }
    };
    const appState = {
      fiches: [],
      sujets: [],
      sources: [],
      loading: true,
      error: null,
      dataSource: "",
      updatedAt: "",
      loadDurationMs: 0,
      activeTab: "fiches",
      viewMode: "grid",
      ficheThemeFilter: "ALL",
      ficheSearch: "",
      dnbSearch: "",
      videoPlaybackSpeed: 1
    };
    function normStr(str) {
      return String(str ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
    }
    function compactKey(str) {
      return normStr(str).replace(/[^a-z0-9]/g, "");
    }
    function escapeHtml(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }
    function jsAttr(val) {
      return escapeHtml(JSON.stringify(String(val ?? "")));
    }
    function extractUrl(val) {
      if (val === null || val === undefined) return "";
      const raw = String(val).trim();
      if (!raw) return "";
      const directMatch = raw.match(/^https?:\/\/[^\s"'<>)]+/i);
      if (directMatch) return directMatch[0];
      if (/^\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(raw)) {
        return "https:" + raw.split(/[\s"'<>)]/)[0];
      }
      const embeddedMatch = raw.match(/https?:\/\/[^\s"'<>)]+/i);
      if (embeddedMatch) return embeddedMatch[0];
      const bareDomainMatch = raw.match(/^(?:www\.)?(?:podeduc\.apps\.education\.fr|tube[^/\s]*\.apps\.education\.fr|nuage\d*\.apps\.education\.fr|youtu\.be|youtube\.com|vimeo\.com|dailymotion\.com|drive\.google\.com)\/[^\s"'<>)]+/i);
      if (bareDomainMatch) return "https://" + bareDomainMatch[0];
      return "";
    }
    function isValidUrl(val) {
      return Boolean(extractUrl(val));
    }
    function firstNonEmpty(row, keys) {
      if (!row || typeof row !== "object") return "";
      for (const key of keys) {
        if (Object.prototype.hasOwnProperty.call(row, key)) {
          const val = String(row[key] ?? "").trim();
          if (val) return val;
        }
      }
      const compactMap = new Map();
      for (const [k, v] of Object.entries(row)) {
        const val = String(v ?? "").trim();
        if (val) {
          const ck = compactKey(k);
          if (ck && !compactMap.has(ck)) compactMap.set(ck, val);
        }
      }
      for (const key of keys) {
        const ck = compactKey(key);
        if (ck && compactMap.has(ck)) return compactMap.get(ck);
      }
      return "";
    }
    function firstValidUrl(row, keys, excludeUrls = []) {
      if (!row || typeof row !== "object") return "";
      const excluded = new Set((Array.isArray(excludeUrls) ? excludeUrls : [excludeUrls]).filter(Boolean));
      for (const key of keys) {
        if (Object.prototype.hasOwnProperty.call(row, key)) {
          const url = extractUrl(row[key]);
          if (url && !excluded.has(url)) return url;
        }
      }
      const compactMap = new Map();
      for (const [k, v] of Object.entries(row)) {
        const url = extractUrl(v);
        if (url && !excluded.has(url)) {
          const ck = compactKey(k);
          if (ck && !compactMap.has(ck)) compactMap.set(ck, url);
        }
      }
      for (const key of keys) {
        const ck = compactKey(key);
        if (ck && compactMap.has(ck)) return compactMap.get(ck);
      }
      return "";
    }
    function findAllUrlsInRow(row) {
      if (!row || typeof row !== "object") return [];
      const results = [];
      for (const [k, v] of Object.entries(row)) {
        const url = extractUrl(v);
        if (url) {
          results.push({
            key: k,
            normKey: normStr(k),
            compactKey: compactKey(k),
            url
          });
        }
      }
      return results;
    }
    function findFirstUrlByColumnPattern(row, regex, excludeUrlPattern = null, excludeUrls = []) {
      if (!row || typeof row !== "object") return "";
      const excluded = new Set((Array.isArray(excludeUrls) ? excludeUrls : [excludeUrls]).filter(Boolean));
      for (const entry of findAllUrlsInRow(row)) {
        if (excluded.has(entry.url)) continue;
        if (regex.test(entry.normKey)) {
          if (excludeUrlPattern && excludeUrlPattern.test(entry.url)) continue;
          return entry.url;
        }
      }
      return "";
    }
    const VIDEO_URL_HOST_RE = /podeduc\.apps\.education\.fr|tube[^/]*\.apps\.education\.fr|peertube|youtu\.be|youtube\.com|vimeo\.com|dailymotion\.com|mediacad|pod\.ac-|\/video\/|\/videos\/|\/w\/|\.(?:mp4|webm|ogg|m3u8)(?:\?|$)/i;
    const DIRECT_VIDEO_FILE_RE = /\.(?:mp4|webm|ogg|m3u8)(?:\?|$)|podeduc\.apps\.education\.fr\/media\/videos\//i;
    const PDF_OR_CLOUD_HOST_RE = /nuage\d*\.apps\.education\.fr|\.pdf(?:\?|$)/i;
    function findFirstVideoUrlInRowValues(row, excludeUrl = "", excludeDirectFile = false) {
      if (!row || typeof row !== "object") return "";
      for (const entry of findAllUrlsInRow(row)) {
        if (excludeUrl && entry.url === excludeUrl) continue;
        if (excludeDirectFile && DIRECT_VIDEO_FILE_RE.test(entry.url)) continue;
        if (VIDEO_URL_HOST_RE.test(entry.url)) return entry.url;
      }
      return "";
    }
    function resolveToulouseVideoUrl(row, pdfUrl) {
      const explicitVideo = firstValidUrl(row, [
        "url_video", "video", "podcast", "url_podcast", "lien_video", "lien_podcast",
        "capsule", "url_capsule", "video_toulouse", "podcast_toulouse", "url_tube",
        "tube", "peertube", "url_peertube", "audio", "url_audio", "media", "url_media",
        "video_url", "podcast_url", "lien_capsule", "lien_tube"
      ], pdfUrl);
      if (explicitVideo) return explicitVideo;
      const byColName = findFirstUrlByColumnPattern(
        row,
        /video|podcast|tube|capsule|youtube|vimeo|peertube|audio|media|podeduc|pod/,
        PDF_OR_CLOUD_HOST_RE,
        pdfUrl
      );
      if (byColName) return byColName;
      const byValueScan = findFirstVideoUrlInRowValues(row, pdfUrl, false);
      if (byValueScan) return byValueScan;
      return "";
    }
    function resolveBordeauxResources(row) {
      const allUrls = findAllUrlsInRow(row);
      let pdfUrl = firstValidUrl(row, [
        "url_pdf", "pdf", "pdf_bordeaux", "lien_pdf", "fiche_pdf", "url_fiche",
        "pdf_url", "lien_fiche", "url_nuage", "nuage"
      ]);
      if (!pdfUrl) {
        pdfUrl = findFirstUrlByColumnPattern(row, /pdf|nuage|fiche/, VIDEO_URL_HOST_RE);
      }
      if (!pdfUrl) {
        const byPdfValue = allUrls.find(e => PDF_OR_CLOUD_HOST_RE.test(e.url) && !VIDEO_URL_HOST_RE.test(e.url));
        if (byPdfValue) pdfUrl = byPdfValue.url;
      }
      let mp4Url = firstValidUrl(row, [
        "url_mp4", "mp4", "video_mp4", "flux_mp4", "mp4_url", "lien_mp4", "direct_mp4", "media_mp4"
      ], pdfUrl);
      if (!mp4Url) {
        mp4Url = findFirstUrlByColumnPattern(row, /mp4|flux|stream/, PDF_OR_CLOUD_HOST_RE, pdfUrl);
      }
      if (!mp4Url) {
        const byMp4Value = allUrls.find(e => e.url !== pdfUrl && DIRECT_VIDEO_FILE_RE.test(e.url));
        if (byMp4Value) mp4Url = byMp4Value.url;
      }
      let videoPageUrl = firstValidUrl(row, [
        "url_video", "video_url", "url_podeduc", "podeduc_url", "podeduc", "lien_podeduc",
        "video", "lien_video", "capsule", "url_capsule", "lien_capsule", "capsule_video",
        "url_capsule_video", "video_bordeaux", "bordeaux_video", "url_video_bordeaux",
        "podcast", "url_podcast", "lien_podcast", "url_pod", "pod", "lien_pod",
        "url_tube", "tube", "peertube", "url_peertube", "media", "url_media", "lien_media",
        "lien_video_bordeaux", "video_podeduc"
      ], pdfUrl);
      if (videoPageUrl && DIRECT_VIDEO_FILE_RE.test(videoPageUrl)) {
        if (!mp4Url) mp4Url = videoPageUrl;
        videoPageUrl = "";
      }
      if (!videoPageUrl) {
        videoPageUrl = findFirstUrlByColumnPattern(
          row,
          /video|podeduc|pod|capsule|tube|youtube|vimeo|peertube|podcast|audio|media|stream|watch|embed/,
          new RegExp(`${PDF_OR_CLOUD_HOST_RE.source}|${DIRECT_VIDEO_FILE_RE.source}`, "i"),
          [pdfUrl, mp4Url]
        );
      }
      if (!videoPageUrl) {
        videoPageUrl = findFirstVideoUrlInRowValues(row, pdfUrl, true);
      }
      if (!mp4Url && !videoPageUrl) {
        const fallbackOther = allUrls.find(e =>
          e.url !== pdfUrl &&
          !PDF_OR_CLOUD_HOST_RE.test(e.url) &&
          !/\.(?:png|jpe?g|gif|webp|svg|ico)(?:\?|$)/i.test(e.url) &&
          !/image|img|thumb|miniature|vignette|icone|logo|pdf|nuage/.test(e.normKey)
        );
        if (fallbackOther) {
          if (DIRECT_VIDEO_FILE_RE.test(fallbackOther.url)) mp4Url = fallbackOther.url;
          else videoPageUrl = fallbackOther.url;
        }
      }
      if (!mp4Url && !videoPageUrl) {
        const rawVideoId = firstNonEmpty(row, ["id_video", "video_id", "id_podeduc", "podeduc_id", "id_capsule"]);
        const cleanId = rawVideoId.replace(/[^0-9]/g, "");
        if (cleanId.length >= 4 && cleanId.length <= 8) {
          videoPageUrl = `https://podeduc.apps.education.fr/video/${cleanId}/`;
          mp4Url = `https://podeduc.apps.education.fr/media/videos/3fa2d086f00ebe66512eae38846612e54d1fe66d45d8ab71209e09d2bb6054b7/${cleanId}/360p.mp4`;
        }
      }
      const finalVideo = mp4Url || videoPageUrl || "";
      const finalVideoPage = videoPageUrl || mp4Url || "";
      return { pdfUrl, mp4Url, videoPageUrl, finalVideo, finalVideoPage };
    }
    function extractBordeauxCode(row, rawTitle = "", videoPageUrl = "", mp4Url = "") {
      const explicit = firstNonEmpty(row, [
        "code_bordeaux", "code_bo", "code_connaissance", "code", "id", "reference"
      ]);
      if (explicit && /^(?:OST|SFC|CCRI)\s*\d+[a-z]?$/i.test(explicit)) {
        return explicit.replace(/\s+/g, "");
      }
      const titleMatch = String(rawTitle || "").match(/\b((?:OST|SFC|CCRI)\s*\d+[a-z]?)\b/i);
      if (titleMatch) return titleMatch[1].replace(/\s+/g, "");
      const urlMatch = `${videoPageUrl} ${mp4Url}`.match(/(?:^|[-_/])((?:ost|sfc|ccri)\d+[a-z]?)(?:[-_/]|$)/i);
      if (urlMatch) return urlMatch[1].toUpperCase();
      return explicit || "";
    }
    function splitList(val) {
      if (Array.isArray(val)) return val.map(v => String(v).trim()).filter(Boolean);
      const str = String(val ?? "").trim();
      if (!str) return [];
      return str
        .split(/[,;|•\n]+/)
        .map(v => v.trim())
        .filter(Boolean);
    }
    function extractKeywordsFromRow(row) {
      if (!row || typeof row !== "object") return [];
      const found = [];
      const seen = new Set();
      const addFromValue = (val) => {
        splitList(val).forEach(item => {
          if (isValidUrl(item)) return;
          const k = normStr(item);
          if (k && !seen.has(k)) {
            seen.add(k);
            found.push(item);
          }
        });
      };
      const direct = firstNonEmpty(row, [
        "mots_cles", "mots_cle", "mot_cle", "mot_cles", "motscles",
        "notions", "notions_cles", "tags", "keywords", "connaissances_cles"
      ]);
      if (direct) addFromValue(direct);
      Object.entries(row).forEach(([colName, val]) => {
        const ck = compactKey(colName);
        if ((ck.includes("motcle") || ck.includes("motscles") || ck.includes("keyword")) && val) {
          addFromValue(val);
        }
      });
      return found;
    }
    function normalizeLinkKey(str) {
      let s = normStr(str).replace(/[^a-z0-9]/g, "");
      if (!s) return "";
      s = s.replace(/^fc0+(\d+)/, "fc$1");
      return s;
    }
    function splitLinkCodes(val) {
      if (!val) return [];
      return splitList(val)
        .flatMap(part => part.split(/\s*\/\s*/))
        .map(s => s.trim())
        .filter(Boolean);
    }
    function buildKeywordMatchVariants(rawText) {
      const base = normStr(rawText)
        .replace(/['’`]/g, "'")
        .replace(/[_/\\-]+/g, " ")
        .replace(/[^a-z0-9' ]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (!base) return [];
      const stripped = base.replace(/^(?:l'|d'|le |la |les |un |une |des |du )/i, "").trim();
      const bases = stripped.length >= 2 && stripped !== base ? [base, stripped] : [base];
      const variants = new Set();
      bases.forEach(str => {
        variants.add(str);
        const noApos = str.replace(/'/g, " ").replace(/\s+/g, " ").trim();
        if (noApos) variants.add(noApos);
        const compact = str.replace(/[' ]+/g, "");
        if (compact.length >= 3) variants.add(compact);
        const singular = noApos
          .split(" ")
          .map(w => (w.length >= 4 ? w.replace(/[sx]$/, "") : w))
          .join(" ")
          .trim();
        if (singular) variants.add(singular);
        const singularCompact = singular.replace(/[' ]+/g, "");
        if (singularCompact.length >= 3) variants.add(singularCompact);
      });
      return Array.from(variants);
    }
    function isPureTechnicalCode(str) {
      const s = String(str ?? "").trim();
      if (!s) return false;
      return /^(?:FC\s*\d+(?:[._-]\d+)?|(?:OST|SFC|CCRI)\s*\d+[a-z]?|T\d+|ST\d+(?:[._-]\d+)?|DNB[-_\s]?\d{2,4}(?:[-_]\w+)?)$/i.test(s);
    }
    function cleanDisplayText(str) {
      let s = String(str ?? "").trim();
      if (!s) return "";
      s = s.replace(/^(?:FC\s*\d+(?:[._-]\d+)?|(?:OST|SFC|CCRI)\s*\d+[a-z]?|T\d+|ST\d+(?:[._-]\d+)?|DNB[-_\s]?\d{2,4}(?:[-_]\w+)?)\s*[:–—\-|.]\s*/i, "");
      s = s.replace(/^(?:OST|SFC|CCRI)\s*\d+[a-z]?\s+(?=[A-ZÀ-ÖØ-Ý])/i, "");
      return s.trim();
    }
    function calculerOrdreCode(code) {
      const s = String(code ?? "").trim();
      const fcMatch = s.match(/FC\s*(\d+)(?:[._-](\d+))?/i);
      if (fcMatch) {
        return parseInt(fcMatch[1], 10) * 100 + (fcMatch[2] ? parseInt(fcMatch[2], 10) : 0);
      }
      const themeMatch = s.match(/(OST|SFC|CCRI)\s*(\d+)([a-z])?/i);
      if (themeMatch) {
        const base = { OST: 1000, SFC: 2000, CCRI: 3000 }[themeMatch[1].toUpperCase()] || 5000;
        const num = parseInt(themeMatch[2], 10) * 30;
        const letter = themeMatch[3] ? themeMatch[3].toLowerCase().charCodeAt(0) - 96 : 0;
        return base + num + letter;
      }
      const numOnly = s.match(/\d+/);
      if (numOnly) return 6000 + parseInt(numOnly[0], 10);
      return 9999;
    }
    function detectThemeBO(raw) {
      const n = normStr(raw);
      if (!n) return "AUTRE";
      if (/\bost\b|^ost\d|objet|societe|usage|cyber|reparabilite|besoin|famille/.test(n)) return "OST";
      if (/\bsfc\b|^sfc\d|structure|fonctionnement|comportement|energie|materiau|reseau|algorith|chaine/.test(n)) return "SFC";
      if (/\bccri\b|^ccri\d|creation|conception|realisation|innovation|projet|gantt|ecoconception/.test(n)) return "CCRI";
      return "AUTRE";
    }
    function getThemeConfig(code) {
      return THEME_CONFIG[code] || THEME_CONFIG.AUTRE;
    }
    function extractSheetsDictionary(payload) {
      if (!payload) return {};
      if (Array.isArray(payload)) {
        return { Fiches: payload };
      }
      if (typeof payload === "object") {
        if (payload.sheets && typeof payload.sheets === "object" && !Array.isArray(payload.sheets)) {
          return payload.sheets;
        }
        if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) {
          return payload.data;
        }
        const result = {};
        Object.entries(payload).forEach(([k, v]) => {
          if (Array.isArray(v)) {
            result[k] = v;
          } else if (v && typeof v === "object" && Array.isArray(v.rows)) {
            result[k] = v.rows;
          }
        });
        return result;
      }
      return {};
    }
    function detectSheetRole(sheetName, rows) {
      const compactName = compactKey(sheetName);
      const sampleRows = Array.isArray(rows) ? rows.slice(0, 100) : [];
      const headerSet = new Set();
      sampleRows.forEach(r => {
        if (r && typeof r === "object") {
          Object.keys(r).forEach(k => headerSet.add(compactKey(k)));
        }
      });
      const compactHeaders = Array.from(headerSet);
      const hasHeader = (re) => compactHeaders.some(h => re.test(h));
      const sampleUrls = sampleRows
        .flatMap(r => (r && typeof r === "object" ? Object.values(r) : []))
        .map(v => extractUrl(v).toLowerCase())
        .filter(Boolean);
      const hasUrl = (re) => sampleUrls.some(u => re.test(u));
      if (compactName.includes("activit") || hasHeader(/^urlactivit/)) {
        return "activites";
      }
      if (
        compactName.includes("sujet") ||
        compactName.includes("annale") ||
        compactName.includes("dnb") ||
        hasHeader(/urlsujet|urlcorrige|urlbareme|connaissancesdnb/)
      ) {
        return "sujets";
      }
      if (compactName.includes("source") || compactName.includes("lienutile") || compactName.includes("reference")) {
        return "sources";
      }
      if (
        compactName.includes("bordeaux") ||
        compactName.includes("bdx") ||
        compactName.includes("podeduc") ||
        compactName.includes("capsule") ||
        hasHeader(/urlpodeduc|podeduc|urlmp4|idvideo|codebordeaux/) ||
        hasUrl(/nuage01\.apps\.education\.fr|podeduc\.apps\.education\.fr/)
      ) {
        return "bordeaux";
      }
      if (
        compactName.includes("toulouse") ||
        compactName.includes("tls") ||
        hasUrl(/nuage03\.apps\.education\.fr|tube-sciences-technologies/)
      ) {
        return "toulouse";
      }
      if (compactName.includes("soustheme") || compactName.includes("programme") || compactName.includes("referentiel")) {
        return "sousthemes";
      }
      if (hasHeader(/codesoustheme|codefc/) && (hasHeader(/urlpdf|pdf|video|podcast/) || sampleUrls.length > 0)) {
        return "toulouse";
      }
      return "unknown";
    }
    function normalizeSujetRow(row, index) {
      const annee = firstNonEmpty(row, ["annee", "year", "session_annee"]);
      const session = firstNonEmpty(row, ["session", "centre", "zone", "epreuve"]);
      const serie = firstNonEmpty(row, ["serie", "voie", "filiere"]);
      const rawTitle = firstNonEmpty(row, ["titre", "intitule", "sujet", "nom", "support", "systeme"]);
      const titre = cleanDisplayText(rawTitle) || rawTitle || `Sujet DNB ${annee || index + 1}`;
      const themePrincipal = cleanDisplayText(firstNonEmpty(row, ["theme_principal", "theme", "domaine", "theme_bo"]));
      const sousThemeBo = cleanDisplayText(firstNonEmpty(row, ["sous_theme_bo", "sous_theme", "chapitre"]));
      const description = firstNonEmpty(row, ["description", "resume", "presentation", "contexte"]);
      let baremePoints = firstNonEmpty(row, ["bareme_points", "points", "note", "notation"]);
      const rawBaremeCol = firstNonEmpty(row, ["bareme"]);
      if (!baremePoints && rawBaremeCol && !isValidUrl(rawBaremeCol)) {
        baremePoints = rawBaremeCol;
      }
      const urlSujet = firstValidUrl(row, [
        "url_sujet", "sujet_pdf", "lien_sujet", "pdf_sujet", "url_pdf", "sujet_url"
      ]) || findFirstUrlByColumnPattern(row, /sujet|enonce/);
      const urlAnnexe = firstValidUrl(row, [
        "url_annexe", "annexe_pdf", "lien_annexe", "pdf_annexe", "annexe", "annexes",
        "url_annexes", "document_reponse", "doc_reponse", "url_doc_reponse", "url_document_reponse"
      ]) || findFirstUrlByColumnPattern(row, /annexe|reponse/);
      const urlCorrige = firstValidUrl(row, [
        "url_corrige", "corrige_pdf", "lien_corrige", "pdf_corrige", "corrige", "correction", "url_correction"
      ]) || findFirstUrlByColumnPattern(row, /corrig|correction/);
      let urlBareme = firstValidUrl(row, [
        "url_bareme", "bareme_pdf", "lien_bareme", "pdf_bareme", "grille_bareme",
        "url_grille", "grille_evaluation", "url_grille_evaluation", "grille_notation"
      ]) || findFirstUrlByColumnPattern(row, /bareme|grille|notation|evaluation/);
      if (!urlBareme && isValidUrl(rawBaremeCol)) {
        urlBareme = extractUrl(rawBaremeCol);
      }
      const motsCles = extractKeywordsFromRow(row).filter(k => !isPureTechnicalCode(k));
      let rawConnaissancesVal = firstNonEmpty(row, [
        "connaissances_dnb", "connaissance_dnb", "connaissances_liees", "connaissances", "notions_dnb"
      ]);
      if (!rawConnaissancesVal) {
        for (const [k, v] of Object.entries(row)) {
          const ck = compactKey(k);
          if ((ck.includes("connaissancednb") || ck.includes("connaissancesdnb")) && String(v ?? "").trim()) {
            rawConnaissancesVal = String(v).trim();
            break;
          }
        }
      }
      const rawConnaissancesDnb = splitList(rawConnaissancesVal);
      const connaissancesDnb = rawConnaissancesDnb
        .map(k => cleanDisplayText(k) || k)
        .filter(k => k && !isPureTechnicalCode(k));
      const connaissancesEntries = rawConnaissancesDnb
        .map(raw => ({
          raw,
          label: cleanDisplayText(raw) || raw,
          variants: buildKeywordMatchVariants(raw),
          linkKey: normalizeLinkKey(raw)
        }))
        .filter(entry => entry.variants.length > 0 || entry.linkKey);
      const linkedKeys = splitLinkCodes(firstNonEmpty(row, [
        "code_sous_theme", "codes_sous_themes", "code_sous_themes", "sous_theme_code",
        "codes_fiches", "fiches", "code_fc", "codes_fc", "liens_fiches", "liaison", "cle_liaison"
      ]));
      const internalKey = `dnb_${index}_${compactKey(annee + "_" + session + "_" + titre).slice(0, 48)}`;
      return {
        _key: internalKey,
        _linkedKeys: linkedKeys,
        _connaissancesEntries: connaissancesEntries,
        annee,
        session,
        serie,
        titre,
        theme_principal: themePrincipal,
        sous_theme_bo: sousThemeBo,
        bareme: baremePoints,
        description,
        mots_cles: motsCles,
        connaissances_dnb: connaissancesDnb,
        url_sujet: urlSujet || "",
        url_annexe: urlAnnexe || "",
        url_corrige: urlCorrige || "",
        url_bareme: urlBareme || ""
      };
    }
    function registerFicheKeywords(targetFiche, keywordsList) {
      if (!targetFiche || !Array.isArray(keywordsList) || keywordsList.length === 0) return;
      if (!targetFiche._motsClesMap) targetFiche._motsClesMap = new Map();
      if (!targetFiche._motsClesPhrases) targetFiche._motsClesPhrases = new Set();
      const existingDisplaySet = new Set(targetFiche.mots_cles.map(k => normStr(k)));
      keywordsList.forEach(rawKw => {
        const cleaned = cleanDisplayText(rawKw) || rawKw;
        const normDisplay = normStr(cleaned);
        if (cleaned && !isPureTechnicalCode(rawKw) && !existingDisplaySet.has(normDisplay)) {
          targetFiche.mots_cles.push(cleaned);
          existingDisplaySet.add(normDisplay);
        }
        const variants = buildKeywordMatchVariants(rawKw);
        variants.forEach(variant => {
          if (!targetFiche._motsClesMap.has(variant)) {
            targetFiche._motsClesMap.set(variant, cleaned || rawKw);
          }
          if (variant.length >= 5) {
            targetFiche._motsClesPhrases.add(variant);
          }
        });
        const lk = normalizeLinkKey(rawKw);
        if (lk && !targetFiche._motsClesMap.has(`__key:${lk}`)) {
          targetFiche._motsClesMap.set(`__key:${lk}`, cleaned || rawKw);
        }
      });
    }
    function processApiData(rawPayload) {
      if (rawPayload && typeof rawPayload === "object" && rawPayload.updatedAt) {
        appState.updatedAt = String(rawPayload.updatedAt);
      }
      const sheetsDict = extractSheetsDictionary(rawPayload);
      const toulouseRows = [];
      const bordeauxRows = [];
      const activitesRows = [];
      const sousThemesRows = [];
      const sujetsRows = [];
      const sourcesRows = [];
      const detectedSheetDiag = [];
      Object.entries(sheetsDict).forEach(([sheetName, rows]) => {
        if (!Array.isArray(rows) || rows.length === 0) return;
        const role = detectSheetRole(sheetName, rows);
        const headers = rows[0] && typeof rows[0] === "object" ? Object.keys(rows[0]) : [];
        detectedSheetDiag.push({ sheetName, role, count: rows.length, headers });
        if (role === "toulouse") toulouseRows.push(...rows);
        else if (role === "bordeaux") bordeauxRows.push(...rows);
        else if (role === "activites") activitesRows.push(...rows);
        else if (role === "sousthemes") sousThemesRows.push(...rows);
        else if (role === "sujets") sujetsRows.push(...rows);
        else if (role === "sources") sourcesRows.push(...rows);
      });
      const ficheMap = new Map();
      const findExistingFicheByNormKey = (normKey) => {
        if (!normKey) return null;
        if (ficheMap.has(normKey)) return ficheMap.get(normKey);
        for (const candidate of ficheMap.values()) {
          if (candidate._linkKeys && candidate._linkKeys.has(normKey)) {
            return candidate;
          }
        }
        return null;
      };
      const ensureFicheRecord = (rawKey, row = {}, isPrimarySource = false) => {
        const keyStr = String(rawKey ?? "").trim();
        const normKey = normalizeLinkKey(keyStr);
        if (!normKey) return null;
        const codeFc = firstNonEmpty(row, ["code_fc", "fc", "code_toulouse", "code_fiche"]);
        const rawSousThemeTitle = firstNonEmpty(row, ["titre_sous_theme", "intitule_sous_theme", "sous_theme_bo", "sous_theme", "chapitre", "partie", "rubrique"]);
        const rawRowTitle = firstNonEmpty(row, ["titre_fc", "titre", "intitule", "nom", "libelle"]);
        const cleanSousTheme = cleanDisplayText(rawSousThemeTitle);
        const cleanRowTitle = cleanDisplayText(rawRowTitle);
        const themeRaw = firstNonEmpty(row, ["theme_bo", "theme", "domaine", "code_theme", "grand_theme"]);
        const desc = firstNonEmpty(row, ["description", "resume", "synthese", "contenu"]);
        const rawMots = extractKeywordsFromRow(row);
        const ordreRaw = Number(firstNonEmpty(row, ["ordre", "num", "numero", "rang", "order"]));
        const preferredMainTitle = isPrimarySource
          ? ((!isPureTechnicalCode(cleanRowTitle) && cleanRowTitle) || (!isPureTechnicalCode(cleanSousTheme) && cleanSousTheme) || "")
          : ((!isPureTechnicalCode(cleanSousTheme) && cleanSousTheme) || (!isPureTechnicalCode(cleanRowTitle) && cleanRowTitle) || "");
        let existing = findExistingFicheByNormKey(normKey);
        if (!existing && codeFc) {
          existing = findExistingFicheByNormKey(normalizeLinkKey(codeFc));
        }
        if (!existing) {
          const resolvedTitre = preferredMainTitle || "Ressource de technologie";
          existing = {
            _key: keyStr,
            _normKey: normKey,
            _linkKeys: new Set([normKey, normalizeLinkKey(codeFc)].filter(Boolean)),
            _motsClesMap: new Map(),
            _motsClesPhrases: new Set(),
            _hasPrimaryTitle: Boolean(isPrimarySource && preferredMainTitle),
            ordre: !Number.isNaN(ordreRaw) && ordreRaw > 0 ? ordreRaw : calculerOrdreCode(keyStr || codeFc),
            titre: resolvedTitre,
            theme_bo: detectThemeBO(themeRaw || `${keyStr} ${codeFc} ${rawSousThemeTitle} ${rawRowTitle}`),
            sous_theme_bo: cleanSousTheme && !isPureTechnicalCode(cleanSousTheme) && cleanSousTheme !== resolvedTitre ? cleanSousTheme : "",
            description: desc,
            mots_cles: [],
            toulouseItems: [],
            bordeaux: [],
            activites: []
          };
          registerFicheKeywords(existing, rawMots);
          ficheMap.set(normKey, existing);
        } else {
          existing._linkKeys.add(normKey);
          if (codeFc) existing._linkKeys.add(normalizeLinkKey(codeFc));
          if (isPrimarySource && preferredMainTitle && (!existing._hasPrimaryTitle || existing.titre === "Ressource de technologie" || isPureTechnicalCode(existing.titre))) {
            existing.titre = preferredMainTitle;
            existing._hasPrimaryTitle = true;
          } else if (!existing._hasPrimaryTitle && preferredMainTitle && (existing.titre === "Ressource de technologie" || isPureTechnicalCode(existing.titre))) {
            existing.titre = preferredMainTitle;
          }
          if (themeRaw && (isPrimarySource || existing.theme_bo === "AUTRE")) {
            const detected = detectThemeBO(themeRaw);
            if (detected !== "AUTRE") existing.theme_bo = detected;
          }
          if (cleanSousTheme && !isPureTechnicalCode(cleanSousTheme) && !existing.sous_theme_bo && cleanSousTheme !== existing.titre) {
            existing.sous_theme_bo = cleanSousTheme;
          }
          if (desc && !existing.description) {
            existing.description = desc;
          }
          registerFicheKeywords(existing, rawMots);
          if (!Number.isNaN(ordreRaw) && ordreRaw > 0 && (isPrimarySource || existing.ordre >= 9999)) {
            existing.ordre = ordreRaw;
          }
        }
        return existing;
      };
      sousThemesRows.forEach((row, idx) => {
        const key = firstNonEmpty(row, ["code_sous_theme", "code", "id", "code_fc"]) || `st_${idx + 1}`;
        ensureFicheRecord(key, row, false);
      });
      toulouseRows.forEach((row, idx) => {
        const rawLinkCodes = splitLinkCodes(firstNonEmpty(row, [
          "code_sous_theme", "codes_sous_themes", "sous_theme_code", "code_fc", "fc", "code", "id"
        ]));
        const primaryKey = rawLinkCodes[0] || `tls_${idx + 1}`;
        const fiche = ensureFicheRecord(primaryKey, row, true);
        if (!fiche) return;
        rawLinkCodes.forEach(c => {
          const nk = normalizeLinkKey(c);
          if (nk) fiche._linkKeys.add(nk);
        });
        registerFicheKeywords(fiche, extractKeywordsFromRow(row));
        const pdfUrl = firstValidUrl(row, [
          "url_pdf", "pdf", "pdf_toulouse", "lien_pdf", "fiche_pdf", "url_fiche", "url_toulouse"
        ]) || findFirstUrlByColumnPattern(row, /pdf|nuage|fiche/, VIDEO_URL_HOST_RE);
        const rawTitle = firstNonEmpty(row, ["titre_fc", "titre", "intitule", "nom", "libelle"]);
        const itemTitle = cleanDisplayText(rawTitle) || fiche.titre;
        const videoUrl = resolveToulouseVideoUrl(row, pdfUrl);
        const cleanPdf = pdfUrl || "";
        const cleanVideo = videoUrl || "";
        if (cleanPdf || cleanVideo) {
          const existingItem = fiche.toulouseItems.find(t =>
            (cleanPdf && t.pdf === cleanPdf) || (t.pdf === cleanPdf && t.video === cleanVideo)
          );
          if (existingItem) {
            if (!existingItem.video && cleanVideo) existingItem.video = cleanVideo;
            if (!existingItem.pdf && cleanPdf) existingItem.pdf = cleanPdf;
          } else {
            fiche.toulouseItems.push({
              titre: itemTitle,
              pdf: cleanPdf,
              video: cleanVideo
            });
          }
        }
      });
      const bordeauxCodeToFiches = new Map();
      const bordeauxTitleToFiches = new Map();
      const sortedBordeauxRows = [...bordeauxRows].sort((a, b) => {
        const hasLinkA = splitLinkCodes(firstNonEmpty(a, [
          "code_sous_theme", "codes_sous_themes", "sous_theme_code", "code_fc", "fc", "liaison", "cle_liaison"
        ])).length > 0 ? 0 : 1;
        const hasLinkB = splitLinkCodes(firstNonEmpty(b, [
          "code_sous_theme", "codes_sous_themes", "sous_theme_code", "code_fc", "fc", "liaison", "cle_liaison"
        ])).length > 0 ? 0 : 1;
        return hasLinkA - hasLinkB;
      });
      let diagBdxPdfCount = 0;
      let diagBdxVideoCount = 0;
      sortedBordeauxRows.forEach((row, idx) => {
        const linkCodes = splitLinkCodes(firstNonEmpty(row, [
          "code_sous_theme", "codes_sous_themes", "sous_theme_code", "code_fc", "fc", "liaison", "cle_liaison"
        ]));
        const rawTitle = firstNonEmpty(row, ["titre", "intitule", "nom", "libelle", "connaissance", "notion"]);
        const { pdfUrl, videoPageUrl, mp4Url, finalVideo, finalVideoPage } = resolveBordeauxResources(row);
        if (pdfUrl) diagBdxPdfCount++;
        if (finalVideo) diagBdxVideoCount++;
        const bdxCode = extractBordeauxCode(row, rawTitle, videoPageUrl, mp4Url);
        const normBdxCode = normalizeLinkKey(bdxCode);
        const bdxTitle = cleanDisplayText(rawTitle) || (bdxCode ? `Ressource ${bdxCode}` : "Ressource Académie de Bordeaux");
        const normBdxTitle = normStr(bdxTitle);
        const duree = firstNonEmpty(row, ["duree", "duration", "temps"]);
        const cleanDuree = duree && normStr(duree) !== "n/c" ? duree : "";
        const rowKeywords = extractKeywordsFromRow(row);
        const linkedFiches = [];
        const addTargetFiche = (fiche) => {
          if (fiche && !linkedFiches.includes(fiche)) linkedFiches.push(fiche);
        };
        if (linkCodes.length > 0) {
          linkCodes.forEach(tk => {
            const nk = normalizeLinkKey(tk);
            if (!nk) return;
            let fiche = findExistingFicheByNormKey(nk);
            if (!fiche) fiche = ensureFicheRecord(tk, row, false);
            addTargetFiche(fiche);
          });
        } else {
          if (normBdxCode && bordeauxCodeToFiches.has(normBdxCode)) {
            bordeauxCodeToFiches.get(normBdxCode).forEach(addTargetFiche);
          }
          if (linkedFiches.length === 0 && normBdxTitle && bordeauxTitleToFiches.has(normBdxTitle)) {
            bordeauxTitleToFiches.get(normBdxTitle).forEach(addTargetFiche);
          }
          if (linkedFiches.length === 0) {
            const fallbackKey = bdxCode || `bdx_${idx + 1}`;
            let fiche = findExistingFicheByNormKey(normalizeLinkKey(fallbackKey));
            if (!fiche) fiche = ensureFicheRecord(fallbackKey, row, false);
            addTargetFiche(fiche);
          }
        }
        linkedFiches.forEach(fiche => {
          if (normBdxCode) {
            if (!bordeauxCodeToFiches.has(normBdxCode)) bordeauxCodeToFiches.set(normBdxCode, new Set());
            bordeauxCodeToFiches.get(normBdxCode).add(fiche);
            fiche._linkKeys.add(normBdxCode);
          }
          if (normBdxTitle && bdxTitle !== "Ressource Académie de Bordeaux") {
            if (!bordeauxTitleToFiches.has(normBdxTitle)) bordeauxTitleToFiches.set(normBdxTitle, new Set());
            bordeauxTitleToFiches.get(normBdxTitle).add(fiche);
          }
          registerFicheKeywords(fiche, rowKeywords);
          if (pdfUrl || finalVideo) {
            const existingBdx = fiche.bordeaux.find(b =>
              (normBdxCode && b._normCode && b._normCode === normBdxCode) ||
              (pdfUrl && b.pdf && b.pdf === pdfUrl) ||
              (finalVideo && b.video && b.video === finalVideo) ||
              (normBdxTitle && b.titre && normStr(b.titre) === normBdxTitle && bdxTitle !== "Ressource Académie de Bordeaux")
            );
            if (existingBdx) {
              if (!existingBdx.pdf && pdfUrl) existingBdx.pdf = pdfUrl;
              if (!existingBdx.video && finalVideo) existingBdx.video = finalVideo;
              if (!existingBdx.video_page && finalVideoPage) existingBdx.video_page = finalVideoPage;
              if (!existingBdx.duree && cleanDuree) existingBdx.duree = cleanDuree;
              if ((!existingBdx._code || !existingBdx._normCode) && bdxCode) {
                existingBdx._code = bdxCode;
                existingBdx._normCode = normBdxCode;
              }
              if ((existingBdx.titre === "Ressource Académie de Bordeaux" || /^Ressource\s+/i.test(existingBdx.titre)) && bdxTitle && !/^Ressource\s+/i.test(bdxTitle)) {
                existingBdx.titre = bdxTitle;
              }
            } else {
              fiche.bordeaux.push({
                _code: bdxCode,
                _normCode: normBdxCode,
                titre: bdxTitle,
                pdf: pdfUrl,
                video: finalVideo,
                video_page: finalVideoPage,
                duree: cleanDuree
              });
            }
          }
        });
      });
      activitesRows.forEach((row) => {
        const linkCodes = splitLinkCodes(firstNonEmpty(row, [
          "code_sous_theme", "codes_sous_themes", "sous_theme_code", "code_fc", "fc", "code"
        ]));
        const typeRaw = firstNonEmpty(row, ["type", "type_activite", "categorie", "format", "nature"]) || "Activité";
        const actDesc = firstNonEmpty(row, ["description", "descriptif", "resume", "details", "consigne"]);
        const actLabel = cleanDisplayText(firstNonEmpty(row, ["titre", "intitule", "nom", "libelle"])) || typeRaw;
        const actUrl = firstValidUrl(row, [
          "url_activites", "url_activite", "activite_url", "lien_activite", "url", "lien", "link"
        ]) || findFirstUrlByColumnPattern(row, /activit|url|lien|quiz|genially|digipad|learningapps|exercice/);
        if (!actUrl && !actDesc) return;
        linkCodes.forEach(code => {
          const nk = normalizeLinkKey(code);
          if (!nk) return;
          const fiche = findExistingFicheByNormKey(nk);
          if (!fiche) return;
          const dup = fiche.activites.some(a => a.url === actUrl && a.type === typeRaw && a.description === actDesc);
          if (!dup) {
            fiche.activites.push({
              type: typeRaw,
              label: actLabel,
              description: actDesc,
              url: actUrl || ""
            });
          }
        });
      });
      const normalizedSujets = sujetsRows
        .map((row, idx) => normalizeSujetRow(row, idx))
        .filter(s => s.titre || s.url_sujet || s.url_corrige || s.url_annexe || s.url_bareme)
        .sort((a, b) => {
          const ya = parseInt(a.annee, 10) || 0;
          const yb = parseInt(b.annee, 10) || 0;
          if (yb !== ya) return yb - ya;
          return a.titre.localeCompare(b.titre, "fr");
        });
      const normalizedSources = sourcesRows
        .map(row => ({
          nom: firstNonEmpty(row, ["nom", "titre", "label", "source", "intitule"]),
          url: firstValidUrl(row, ["url", "lien", "link", "href"]) || findFirstUrlByColumnPattern(row, /url|lien|http/),
          description: firstNonEmpty(row, ["description", "detail", "categorie"])
        }))
        .filter(s => s.nom && s.url);
      const themeOrder = { OST: 1, SFC: 2, CCRI: 3, AUTRE: 4 };
      const finalFiches = Array.from(ficheMap.values()).sort((a, b) => {
        const oa = a.ordre ?? 9999;
        const ob = b.ordre ?? 9999;
        if (oa !== ob) return oa - ob;
        const ta = themeOrder[a.theme_bo] || 9;
        const tb = themeOrder[b.theme_bo] || 9;
        if (ta !== tb) return ta - tb;
        return a.titre.localeCompare(b.titre, "fr");
      });
      appState.fiches = finalFiches;
      appState.sujets = normalizedSujets;
      appState.sources = normalizedSources;
      appState._diag = {
        source: appState.dataSource,
        updatedAt: appState.updatedAt,
        loadDurationMs: appState.loadDurationMs,
        sheets: detectedSheetDiag,
        bordeauxRowsCount: bordeauxRows.length,
        bordeauxPdfCount: diagBdxPdfCount,
        bordeauxVideoCount: diagBdxVideoCount,
        sampleBordeauxRow: bordeauxRows[0] || null
      };
      console.info("[TechnoHub] Données chargées :", appState._diag);
      updateFooterTimestamp();
      renderDebugPanel();
    }
    function updateFooterTimestamp() {
      const el = document.getElementById("footer-updated-at");
      if (!el) return;
      if (!appState.updatedAt) {
        el.classList.add("hidden");
        return;
      }
      const d = new Date(appState.updatedAt);
      if (Number.isNaN(d.getTime())) {
        el.classList.add("hidden");
        return;
      }
      const formatted = d.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
      el.textContent = ` · Mise à jour : ${formatted}`;
      el.classList.remove("hidden");
    }
    function renderDebugPanel() {
      const panel = document.getElementById("api-debug-panel");
      if (!panel) return;
      const params = new URLSearchParams(window.location.search);
      if (params.get("debug") !== "1" || !appState._diag) {
        panel.classList.add("hidden");
        return;
      }
      const d = appState._diag;
      const sheetsHtml = d.sheets.map(s => `
        <div class="p-2 rounded-lg tech-subtle">
          <span class="font-bold text-cyan-400">${escapeHtml(s.sheetName)}</span>
          <span class="ink-muted">→ rôle : <strong>${escapeHtml(s.role)}</strong> (${s.count} lignes)</span>
          <div class="font-mono-tech text-[11px] ink-secondary mt-1 break-all">Colonnes : ${escapeHtml(s.headers.join(", "))}</div>
        </div>
      `).join("");
      const sampleHtml = d.sampleBordeauxRow
        ? `<pre class="p-2 rounded-lg tech-subtle font-mono-tech text-[11px] overflow-x-auto ink-secondary">${escapeHtml(JSON.stringify(d.sampleBordeauxRow, null, 2))}</pre>`
        : `<p class="ink-muted">Aucune ligne Bordeaux reçue.</p>`;
      panel.innerHTML = `
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <strong class="text-cyan-400">Mode diagnostic (?debug=1)</strong>
          <span class="font-mono-tech ink-secondary">Source : <strong>${escapeHtml(d.source || "inconnue")}</strong> · ${d.loadDurationMs} ms${d.updatedAt ? ` · Export : ${escapeHtml(d.updatedAt)}` : ""}</span>
        </div>
        <div class="font-mono-tech text-[11px] ink-muted">Bordeaux : ${d.bordeauxRowsCount} lignes · ${d.bordeauxPdfCount} PDF · ${d.bordeauxVideoCount} vidéos</div>
        <div class="space-y-1.5">${sheetsHtml}</div>
        <div>
          <div class="font-bold ink-muted mb-1">Aperçu brut de la 1re ligne Bordeaux reçue :</div>
          ${sampleHtml}
        </div>
      `;
      panel.classList.remove("hidden");
    }
    async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 8000) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const resp = await fetch(url, { ...options, signal: controller.signal });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return await resp.json();
      } finally {
        clearTimeout(timer);
      }
    }
    function fetchJsonp(url, timeoutMs = 15000) {
      return new Promise((resolve, reject) => {
        const cbName = `__gas_cb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
        const script = document.createElement("script");
        let done = false;
        const cleanup = () => {
          done = true;
          delete window[cbName];
          if (script.parentNode) script.parentNode.removeChild(script);
        };
        const timer = setTimeout(() => {
          if (!done) {
            cleanup();
            reject(new Error("Délai d'attente dépassé (JSONP)."));
          }
        }, timeoutMs);
        window[cbName] = (data) => {
          if (!done) {
            clearTimeout(timer);
            cleanup();
            resolve(data);
          }
        };
        script.onerror = () => {
          if (!done) {
            clearTimeout(timer);
            cleanup();
            reject(new Error("Impossible de joindre l'API Google Apps Script."));
          }
        };
        const sep = url.includes("?") ? "&" : "?";
        script.src = `${url}${sep}callback=${cbName}&nocache=${Date.now()}`;
        document.body.appendChild(script);
      });
    }
    async function fetchPayloadWithFallback(forceRefresh = false) {
      const params = new URLSearchParams(window.location.search);
      const forceGasOnly = params.get("source") === "gas";
      const cacheBust = forceRefresh ? `?t=${Date.now()}` : "";
      const fetchOpts = {
        method: "GET",
        redirect: "follow",
        cache: forceRefresh ? "no-store" : "default"
      };
      if (!forceGasOnly) {
        try {
          const data = await fetchJsonWithTimeout(`${GITHUB_DATA_URL}${cacheBust}`, fetchOpts, 6000);
          return { payload: data, source: "GitHub Raw (data.json)" };
        } catch (errRaw) {
          console.warn("[TechnoHub] GitHub Raw indisponible, tentative CDN jsDelivr...", errRaw);
        }
        try {
          const data = await fetchJsonWithTimeout(`${GITHUB_CDN_URL}${cacheBust}`, fetchOpts, 6000);
          return { payload: data, source: "CDN jsDelivr (data.json)" };
        } catch (errCdn) {
          console.warn("[TechnoHub] CDN jsDelivr indisponible, bascule sur Google Apps Script...", errCdn);
        }
      }
      if (typeof google !== "undefined" && google.script && google.script.run) {
        const data = await new Promise((resolve, reject) => {
          google.script.run
            .withSuccessHandler(resolve)
            .withFailureHandler(reject)
            .getAllSheetsData(forceRefresh ? { refresh: 1 } : {});
        });
        return { payload: data, source: "Google Apps Script (natif)" };
      }
      const gasTarget = `${APPS_SCRIPT_URL}${APPS_SCRIPT_URL.includes("?") ? "&" : "?"}${forceRefresh ? "refresh=1&" : ""}t=${Date.now()}`;
      try {
        const data = await fetchJsonWithTimeout(gasTarget, { method: "GET", redirect: "follow" }, 12000);
        return { payload: data, source: "Google Apps Script (secours)" };
      } catch (errGasFetch) {
        const data = await fetchJsonp(APPS_SCRIPT_URL + (forceRefresh ? "?refresh=1" : ""));
        return { payload: data, source: "Google Apps Script (JSONP)" };
      }
    }
    async function syncData(forceRefresh = false) {
      appState.loading = true;
      appState.error = null;
      hideErrorBanner();
      setRefreshSpin(true);
      renderLoadingPlaceholders();
      const t0 = performance.now();
      try {
        const { payload, source } = await fetchPayloadWithFallback(forceRefresh);
        appState.dataSource = source;
        appState.loadDurationMs = Math.round(performance.now() - t0);
        processApiData(payload);
        appState.loading = false;
        updateStatsHUD();
        renderSourcesDropdown();
        populateDnbFilters();
        renderFiches();
        renderSujets();
      } catch (err) {
        console.error("Erreur lors du chargement des données :", err);
        appState.loading = false;
        appState.error = err?.message || "Impossible de récupérer les données depuis GitHub ou Google Apps Script.";
        showErrorBanner(appState.error);
        renderFiches();
        renderSujets();
      } finally {
        setRefreshSpin(false);
        refreshIcons();
      }
    }
    function syncFromAppsScript(forceRefresh = false) {
      return syncData(forceRefresh);
    }
    function setRefreshSpin(spinning) {
      const icon = document.getElementById("sync-refresh-icon");
      if (!icon) return;
      icon.classList.toggle("animate-spin", Boolean(spinning));
    }
    function showErrorBanner(msg) {
      const banner = document.getElementById("api-error-banner");
      const text = document.getElementById("api-error-message");
      if (text) text.textContent = msg;
      if (banner) banner.classList.remove("hidden");
    }
    function hideErrorBanner() {
      const banner = document.getElementById("api-error-banner");
      if (banner) banner.classList.add("hidden");
    }
    function refreshIcons() {
      if (typeof lucide !== "undefined" && lucide.createIcons) {
        lucide.createIcons();
      }
    }
    function getMatchedConnaissances(fiche, sujet) {
      if (!fiche || !sujet) return [];
      const matched = [];
      const seen = new Set();
      const ficheKwMap = fiche._motsClesMap;
      const fichePhrases = fiche._motsClesPhrases;
      const entries = Array.isArray(sujet._connaissancesEntries) ? sujet._connaissancesEntries : [];
      if (ficheKwMap && ficheKwMap.size > 0 && entries.length > 0) {
        entries.forEach(entry => {
          let hitLabel = "";
          for (const v of entry.variants) {
            if (ficheKwMap.has(v)) {
              hitLabel = entry.label || ficheKwMap.get(v);
              break;
            }
          }
          if (!hitLabel && entry.linkKey && ficheKwMap.has(`__key:${entry.linkKey}`)) {
            hitLabel = entry.label || ficheKwMap.get(`__key:${entry.linkKey}`);
          }
          if (!hitLabel && fichePhrases && fichePhrases.size > 0) {
            const longVariants = entry.variants.filter(v => v.includes(" ") && v.length >= 6);
            for (const lv of longVariants) {
              for (const fp of fichePhrases) {
                if (fp.includes(" ") && fp.length >= 6 && (fp.includes(lv) || lv.includes(fp))) {
                  hitLabel = entry.label || ficheKwMap.get(fp);
                  break;
                }
              }
              if (hitLabel) break;
            }
          }
          if (hitLabel) {
            const normHit = normStr(hitLabel);
            if (!seen.has(normHit)) {
              seen.add(normHit);
              matched.push(hitLabel);
            }
          }
        });
      }
      return matched;
    }
    function isFicheLinkedToSujet(fiche, sujet) {
      if (!fiche || !sujet) return false;
      if (getMatchedConnaissances(fiche, sujet).length > 0) {
        return true;
      }
      const ficheKeys = fiche._linkKeys || new Set([fiche._normKey]);
      if (Array.isArray(sujet._linkedKeys) && sujet._linkedKeys.some(k => ficheKeys.has(normalizeLinkKey(k)))) {
        return true;
      }
      if (Array.isArray(sujet._connaissancesEntries) && sujet._connaissancesEntries.some(e => e.linkKey && ficheKeys.has(e.linkKey))) {
        return true;
      }
      return false;
    }
    function getLinkedDNBForFiche(fiche) {
      if (!fiche || appState.sujets.length === 0) return [];
      return appState.sujets.filter(sujet => isFicheLinkedToSujet(fiche, sujet));
    }
    function getLinkedFichesForSujet(sujet) {
      if (!sujet || appState.fiches.length === 0) return [];
      return appState.fiches.filter(fiche => isFicheLinkedToSujet(fiche, sujet));
    }
    function updateStatsHUD() {
      let totalPdfs = 0;
      let totalVideos = 0;
      let totalActivites = 0;
      appState.fiches.forEach(f => {
        f.toulouseItems.forEach(t => {
          if (t.pdf) totalPdfs++;
          if (t.video) totalVideos++;
        });
        f.bordeaux.forEach(b => {
          if (b.pdf) totalPdfs++;
          if (b.video) totalVideos++;
        });
        totalActivites += f.activites.length;
      });
      const setTxt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(val);
      };
      setTxt("stat-fiches", appState.fiches.length);
      setTxt("stat-pdfs", totalPdfs);
      setTxt("stat-videos", totalVideos);
      setTxt("stat-activites", totalActivites);
      setTxt("stat-dnb", appState.sujets.length);
    }
    function renderSourcesDropdown() {
      const wrapper = document.getElementById("sources-dropdown-wrapper");
      const menu = document.getElementById("sources-dropdown-menu");
      if (!wrapper || !menu) return;
      if (appState.sources.length === 0) {
        wrapper.classList.add("hidden");
        return;
      }
      wrapper.classList.remove("hidden");
      menu.innerHTML = appState.sources.map(src => `
        <a
          href="${escapeHtml(src.url)}"
          target="_blank"
          rel="noopener noreferrer"
          class="flex items-start justify-between gap-2 p-2.5 rounded-xl hover:bg-cyan-500/10 transition"
        >
          <div class="min-w-0">
            <div class="text-xs font-bold ink-main truncate">${escapeHtml(src.nom)}</div>
            ${src.description ? `<div class="text-[11px] ink-muted line-clamp-2 mt-0.5">${escapeHtml(src.description)}</div>` : ""}
          </div>
          <i data-lucide="external-link" class="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5"></i>
        </a>
      `).join("");
    }
    function toggleSourcesDropdown() {
      const menu = document.getElementById("sources-dropdown-menu");
      if (menu) menu.classList.toggle("hidden");
    }
    function switchMainTab(tab) {
      appState.activeTab = tab;
      const viewFiches = document.getElementById("view-fiches");
      const viewDnb = document.getElementById("view-dnb");
      const viewContact = document.getElementById("view-contact");
      const btnFiches = document.getElementById("nav-tab-fiches");
      const btnDnb = document.getElementById("nav-tab-dnb");
      const btnContact = document.getElementById("nav-tab-contact");
      const activeClasses = "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm";
      const inactiveClasses = "ink-secondary hover:ink-main";
      if (tab === "fiches") {
        viewFiches.classList.remove("hidden");
        viewDnb.classList.add("hidden");
        viewContact.classList.add("hidden");
        btnFiches.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm";
        btnDnb.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ink-secondary hover:ink-main";
        btnContact.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ink-secondary hover:ink-main";
      } else if (tab === "dnb") {
        viewFiches.classList.add("hidden");
        viewDnb.classList.remove("hidden");
        viewContact.classList.add("hidden");
        btnDnb.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm";
        btnFiches.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ink-secondary hover:ink-main";
        btnContact.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ink-secondary hover:ink-main";
      } else {
        viewFiches.classList.add("hidden");
        viewDnb.classList.add("hidden");
        viewContact.classList.remove("hidden");
        btnContact.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm";
        btnFiches.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ink-secondary hover:ink-main";
        btnDnb.className = "flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ink-secondary hover:ink-main";
      }
      refreshIcons();
    }
    function toggleTheme() {
      const root = document.documentElement;
      const isDark = root.getAttribute("data-theme") === "dark";
      const next = isDark ? "light" : "dark";
      root.setAttribute("data-theme", next);
      const sun = document.getElementById("theme-icon-sun");
      const moon = document.getElementById("theme-icon-moon");
      const label = document.getElementById("theme-label");
      if (next === "dark") {
        sun?.classList.remove("hidden");
        moon?.classList.add("hidden");
        if (label) label.textContent = "Clair";
      } else {
        sun?.classList.add("hidden");
        moon?.classList.remove("hidden");
        if (label) label.textContent = "Sombre";
      }
    }

    // =======================================================================
    // Fonctions Contact & Collaboration (réutilisent les helpers existants)
    // =======================================================================
    let toastTimeout = null;
    let btnFeedbackTimeout = null;

    const DEFAULT_MESSAGE_TEMPLATE = [
      "Bonjour,",
      "",
      "Je vous contacte au sujet du portail TechnoHub (https://www.profdetech.fr/technohub).",
      "",
      "• Nom / Prénom : ",
      "• Professeur de Technologie / STI : Oui / Non",
      "• Adresse académique (pour vérifier que vous faites partie de l'Éducation nationale) : ",
      "• Académie / Localisation : ",
      "• Adresse Gmail (si souhait d'accès commentateur sur la base Google Sheets) : ",
      "",
      "Objet de mon message (conservez ce qui vous concerne) :",
      "- Collaborer sur la base de données (accès commentateur)",
      "- Signaler un lien manquant ou cassé",
      "- Partager des corrigés, barèmes ou annexes DNB",
      "- Proposer de nouvelles ressources (sites, activités, exercices...)",
      "",
      "Précisions ou liens à partager :",
      "[Écrivez votre message ou collez vos liens ici]",
      "",
      "Bien cordialement,"
    ].join("\n");

    function showToast(message) {
      const banner = document.getElementById("toast-banner");
      const text = document.getElementById("toast-text");
      if (!banner || !text) return;
      text.textContent = message;
      banner.classList.remove("hidden");
      if (toastTimeout) clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => banner.classList.add("hidden"), 3200);
    }

    function fallbackCopy(text, successMsg) {
      try {
        const tempArea = document.createElement("textarea");
        tempArea.value = text;
        tempArea.setAttribute("readonly", "");
        tempArea.style.position = "fixed";
        tempArea.style.left = "-9999px";
        document.body.appendChild(tempArea);
        tempArea.select();
        document.execCommand("copy");
        document.body.removeChild(tempArea);
        showToast(successMsg);
      } catch (err) {
        console.error("Erreur lors de la copie :", err);
      }
    }

    function copyToClipboard(text, successMsg = "Copié dans le presse-papiers !") {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
          .then(() => showToast(successMsg))
          .catch(() => fallbackCopy(text, successMsg));
      } else {
        fallbackCopy(text, successMsg);
      }
    }

    function copyMessageTemplate() {
      const textarea = document.getElementById("message-template");
      const content = textarea ? textarea.value : DEFAULT_MESSAGE_TEMPLATE;
      copyToClipboard(content, "Corps du message copié ! Collez-le dans votre messagerie.");

      const label = document.getElementById("btn-copy-body-label");
      if (label) {
        label.textContent = "Message copié !";
        if (btnFeedbackTimeout) clearTimeout(btnFeedbackTimeout);
        btnFeedbackTimeout = setTimeout(() => {
          label.textContent = "Copier le corps du message";
        }, 2200);
      }
    }

    function resetTemplate() {
      const textarea = document.getElementById("message-template");
      if (textarea) {
        textarea.value = DEFAULT_MESSAGE_TEMPLATE;
        showToast("Modèle de message rétabli.");
      }
    }

    function renderLoadingPlaceholders() {
      const grid = document.getElementById("fiches-grid-container");
      const dnbGrid = document.getElementById("dnb-grid-container");
      const skeleton = Array.from({ length: 6 }).map(() => `
        <div class="tech-card rounded-2xl p-5 space-y-4 animate-pulse">
          <div class="h-5 w-44 rounded-lg bg-slate-700/40"></div>
          <div class="h-6 w-3/4 rounded-lg bg-slate-700/50"></div>
          <div class="space-y-2">
            <div class="h-9 w-full rounded-xl bg-slate-700/30"></div>
            <div class="h-9 w-full rounded-xl bg-slate-700/30"></div>
          </div>
        </div>
      `).join("");
      if (grid) grid.innerHTML = skeleton;
      if (dnbGrid) dnbGrid.innerHTML = skeleton;
    }
    function getActivityIconName(typeStr) {
      const t = normStr(typeStr);
      if (t.includes("quiz") || t.includes("qcm") || t.includes("test") || t.includes("eval")) return "help-circle";
      if (t.includes("jeu") || t.includes("game") || t.includes("escape") || t.includes("defi")) return "gamepad-2";
      if (t.includes("video") || t.includes("capsule")) return "play-circle";
      if (t.includes("tp") || t.includes("atelier") || t.includes("manip") || t.includes("pratique")) return "wrench";
      if (t.includes("code") || t.includes("scratch") || t.includes("python") || t.includes("prog")) return "code-2";
      if (t.includes("exercice") || t.includes("entrain")) return "pencil-ruler";
      return "sparkles";
    }
    function setFicheThemeFilter(themeCode) {
      appState.ficheThemeFilter = themeCode;
      document.querySelectorAll(".fiche-theme-btn").forEach(btn => {
        const code = btn.getAttribute("data-theme-filter");
        const isActive = code === themeCode;
        if (isActive) {
          const activeClass = code === "ALL"
            ? "bg-cyan-500 text-slate-950 border-cyan-400 shadow-sm"
            : getThemeConfig(code).activeBtnClass;
          btn.className = `fiche-theme-btn px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${activeClass}`;
        } else {
          btn.className = "fiche-theme-btn px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer border tech-subtle ink-secondary hover:border-cyan-400/50";
        }
      });
      renderFiches();
    }
    function handleFichesSearch(val) {
      appState.ficheSearch = val;
      const clearBtn = document.getElementById("fiches-search-clear");
      if (clearBtn) clearBtn.classList.toggle("hidden", !val.trim());
      renderFiches();
    }
    function clearFichesSearch() {
      const input = document.getElementById("fiches-search-input");
      if (input) input.value = "";
      handleFichesSearch("");
    }
    function resetFichesFilters() {
      appState.ficheSearch = "";
      const input = document.getElementById("fiches-search-input");
      if (input) input.value = "";
      const clearBtn = document.getElementById("fiches-search-clear");
      if (clearBtn) clearBtn.classList.add("hidden");
      setFicheThemeFilter("ALL");
    }
    function setFichesViewMode(mode) {
      appState.viewMode = mode;
      const gridEl = document.getElementById("fiches-grid-container");
      const tableEl = document.getElementById("fiches-table-container");
      const btnGrid = document.getElementById("btn-view-grid");
      const btnTable = document.getElementById("btn-view-table");
      if (mode === "grid") {
        gridEl?.classList.remove("hidden");
        tableEl?.classList.add("hidden");
        btnGrid.className = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer bg-cyan-500 text-slate-950";
        btnTable.className = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ink-secondary hover:ink-main";
      } else {
        gridEl?.classList.add("hidden");
        tableEl?.classList.remove("hidden");
        btnTable.className = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer bg-cyan-500 text-slate-950";
        btnGrid.className = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ink-secondary hover:ink-main";
      }
      renderFiches();
    }
    function getFilteredFiches() {
      const q = normStr(appState.ficheSearch);
      return appState.fiches.filter(f => {
        if (appState.ficheThemeFilter !== "ALL" && f.theme_bo !== appState.ficheThemeFilter) {
          return false;
        }
        if (!q) return true;
        const themeCfg = getThemeConfig(f.theme_bo);
        const linkedDnb = getLinkedDNBForFiche(f);
        const tlsText = f.toulouseItems.map(t => t.titre).join(" ");
        const bdxText = f.bordeaux.map(b => b.titre).join(" ");
        const actText = f.activites.map(a => `${a.type} ${a.label} ${a.description || ""}`).join(" ");
        const dnbText = linkedDnb.map(d => `${d.titre} ${d.annee} ${d.session} ${(d.connaissances_dnb || []).join(" ")}`).join(" ");
        const haystack = normStr(
          `${f.titre} ${themeCfg.shortLabel} ${f.sous_theme_bo} ${f.description} ${f.mots_cles.join(" ")} ${tlsText} ${bdxText} ${actText} ${dnbText}`
        );
        return haystack.includes(q);
      });
    }
    function renderFiches() {
      if (appState.loading) return;
      const filtered = getFilteredFiches();
      const summary = document.getElementById("fiches-results-summary");
      const resetBtn = document.getElementById("btn-reset-fiches-filters");
      const gridContainer = document.getElementById("fiches-grid-container");
      const tableBody = document.getElementById("fiches-table-body");
      const hasFilters = appState.ficheThemeFilter !== "ALL" || appState.ficheSearch.trim() !== "";
      if (resetBtn) resetBtn.classList.toggle("hidden", !hasFilters);
      if (summary) {
        summary.innerHTML = `Affichage de <strong class="ink-main">${filtered.length}</strong> thématique${filtered.length > 1 ? "s" : ""} sur <strong class="ink-main">${appState.fiches.length}</strong>`;
      }
      if (filtered.length === 0) {
        const emptyHtml = `
          <div class="col-span-full tech-card rounded-2xl p-10 text-center space-y-3">
            <i data-lucide="search-x" class="w-9 h-9 ink-muted mx-auto"></i>
            <p class="text-sm font-bold ink-main">Aucune fiche ne correspond à votre recherche.</p>
            <button type="button" onclick="resetFichesFilters()" class="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer">
              Afficher toutes les thématiques
            </button>
          </div>
        `;
        if (gridContainer) gridContainer.innerHTML = emptyHtml;
        if (tableBody) tableBody.innerHTML = `<tr><td colspan="5" class="py-10 text-center text-sm ink-muted">Aucune fiche ne correspond à votre recherche.</td></tr>`;
        refreshIcons();
        return;
      }
      if (appState.viewMode === "grid" && gridContainer) {
        gridContainer.innerHTML = filtered.map(f => {
          const cfg = getThemeConfig(f.theme_bo);
          const linkedDnb = getLinkedDNBForFiche(f);
          const toulouseHtml = f.toulouseItems.length > 0 ? `
            <div class="space-y-1.5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <i data-lucide="file-text" class="w-3 h-3"></i>
                <span>Académie de Toulouse</span>
              </div>
              <div class="space-y-1.5">
                ${f.toulouseItems.map(item => `
                  <div class="flex items-center justify-between gap-2 p-2 rounded-xl tech-subtle">
                    <span class="text-xs font-medium ink-main truncate min-w-0 flex-1" title="${escapeHtml(item.titre)}">
                      ${escapeHtml(item.titre)}
                    </span>
                    <div class="flex items-center gap-1.5 shrink-0">
                      ${item.pdf ? `
                        <a
                          href="${escapeHtml(item.pdf)}"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[11px] font-bold transition"
                          title="Ouvrir la fiche PDF Toulouse"
                        >
                          <i data-lucide="file-text" class="w-3 h-3"></i>
                          <span>PDF</span>
                        </a>
                      ` : ""}
                      ${item.video ? `
                        <div class="inline-flex items-center rounded-lg overflow-hidden border border-sky-500/30">
                          <button
                            type="button"
                            onclick='openVideoModal(${jsAttr(item.video)}, ${jsAttr(item.titre)}, "Académie de Toulouse", ${jsAttr(item.video)})'
                            class="inline-flex items-center gap-1 px-2 py-1 bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 text-[11px] font-bold transition cursor-pointer"
                            title="Lire la capsule vidéo Toulouse dans le lecteur intégré"
                          >
                            <i data-lucide="play" class="w-3 h-3"></i>
                            <span>Vidéo</span>
                          </button>
                          <a
                            href="${escapeHtml(item.video)}"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="inline-flex items-center justify-center px-1.5 py-1 bg-sky-500/10 hover:bg-sky-500/25 text-sky-400 border-l border-sky-500/30 transition"
                            title="Ouvrir la vidéo Toulouse sur Tube dans un nouvel onglet"
                            aria-label="Ouvrir la vidéo Toulouse dans un nouvel onglet"
                          >
                            <i data-lucide="external-link" class="w-3 h-3"></i>
                          </a>
                        </div>
                      ` : ""}
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : "";
          const bordeauxHtml = f.bordeaux.length > 0 ? `
            <div class="space-y-1.5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1.5">
                  <i data-lucide="video" class="w-3 h-3"></i>
                  <span>Académie de Bordeaux</span>
                </span>
                <span class="font-mono-tech text-[10px] ink-muted">${f.bordeaux.length}</span>
              </div>
              <div class="space-y-1.5">
                ${f.bordeaux.map(b => `
                  <div class="flex items-center justify-between gap-2 p-2 rounded-xl tech-subtle">
                    <span class="text-xs font-medium ink-secondary truncate min-w-0 flex-1" title="${escapeHtml(b.titre)}">
                      ${escapeHtml(b.titre)}
                    </span>
                    <div class="flex items-center gap-1.5 shrink-0">
                      ${b.pdf ? `
                        <a
                          href="${escapeHtml(b.pdf)}"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[11px] font-bold transition"
                          title="Ouvrir la fiche PDF Bordeaux"
                        >
                          <i data-lucide="file-text" class="w-3 h-3"></i>
                          <span>PDF</span>
                        </a>
                      ` : ""}
                      ${b.video ? `
                        <div class="inline-flex items-center rounded-lg overflow-hidden border border-emerald-500/30">
                          <button
                            type="button"
                            onclick='openVideoModal(${jsAttr(b.video)}, ${jsAttr(b.titre)}, "Académie de Bordeaux", ${jsAttr(b.video_page || b.video)})'
                            class="inline-flex items-center gap-1 px-2 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[11px] font-bold transition cursor-pointer"
                            title="Lire la capsule vidéo Bordeaux dans le lecteur intégré"
                          >
                            <i data-lucide="play" class="w-3 h-3"></i>
                            <span>${b.duree ? escapeHtml(b.duree) : "Vidéo"}</span>
                          </button>
                          <a
                            href="${escapeHtml(b.video_page || b.video)}"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="inline-flex items-center justify-center px-1.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/25 text-emerald-400 border-l border-emerald-500/30 transition"
                            title="Ouvrir la vidéo Bordeaux dans un nouvel onglet"
                            aria-label="Ouvrir la vidéo Bordeaux dans un nouvel onglet"
                          >
                            <i data-lucide="external-link" class="w-3 h-3"></i>
                          </a>
                        </div>
                      ` : ""}
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : "";
          const activitesHtml = f.activites.length > 0 ? `
            <div class="space-y-1.5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-violet-400 flex items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1.5">
                  <i data-lucide="sparkles" class="w-3 h-3"></i>
                  <span>Activités</span>
                </span>
                <span class="font-mono-tech text-[10px] ink-muted">${f.activites.length}</span>
              </div>
              <div class="space-y-1.5">
                ${f.activites.map(act => {
                  const iconName = getActivityIconName(act.type);
                  return `
                    <div class="p-2 rounded-xl bg-violet-500/10 border border-violet-500/25 flex items-start justify-between gap-2">
                      <div class="min-w-0 flex-1 space-y-0.5">
                        <div class="flex items-center gap-1.5 text-xs font-bold text-violet-300">
                          <i data-lucide="${iconName}" class="w-3.5 h-3.5 shrink-0"></i>
                          <span class="truncate">${escapeHtml(act.label || act.type)}</span>
                        </div>
                        ${act.description ? `
                          <p class="text-[11px] ink-secondary leading-snug line-clamp-2" title="${escapeHtml(act.description)}">
                            ${escapeHtml(act.description)}
                          </p>
                        ` : ""}
                      </div>
                      ${act.url ? `
                        <a
                          href="${escapeHtml(act.url)}"
                          target="_blank"
                          rel="noopener noreferrer"
                          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-bold transition shrink-0"
                        >
                          <span>Ouvrir</span>
                          <i data-lucide="external-link" class="w-3 h-3"></i>
                        </a>
                      ` : ""}
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          ` : "";
          return `
            <article class="tech-card tech-card-hover rounded-2xl border-l-4 ${cfg.accentBorder} p-5 flex flex-col justify-between gap-4 min-w-0">
              <div class="space-y-3.5 min-w-0">
                <!-- En-tête de la carte -->
                <div class="space-y-2 min-w-0">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold max-w-full truncate ${cfg.badgeClass}">
                      ${escapeHtml(cfg.shortLabel)}
                    </span>
                  </div>
                  <h2 class="text-base sm:text-lg font-bold ink-main leading-snug break-words">
                    ${escapeHtml(f.titre)}
                  </h2>
                  ${f.sous_theme_bo ? `
                    <p class="text-xs font-medium ink-muted">${escapeHtml(f.sous_theme_bo)}</p>
                  ` : ""}
                  ${f.description ? `
                    <p class="text-xs ink-secondary leading-relaxed line-clamp-2">${escapeHtml(f.description)}</p>
                  ` : ""}
                </div>
                <!-- Ressources Toulouse / Bordeaux / Activités -->
                <div class="space-y-3">
                  ${toulouseHtml}
                  ${bordeauxHtml}
                  ${activitesHtml}
                </div>
              </div>
              <!-- Pied de carte : Annales DNB reliées + Bouton Détails -->
              <div class="pt-3 border-t border-slate-700/30 flex items-center justify-between gap-2 flex-wrap">
                ${linkedDnb.length > 0 ? `
                  <button
                    type="button"
                    onclick='openFicheModal(${jsAttr(f._key)})'
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 text-[11px] font-bold transition cursor-pointer"
                  >
                    <i data-lucide="graduation-cap" class="w-3.5 h-3.5"></i>
                    <span>${linkedDnb.length} annale${linkedDnb.length > 1 ? "s" : ""} DNB</span>
                  </button>
                ` : `
                  <span class="text-[11px] ink-muted">Cycle 4 · BO 2024</span>
                `}
                <button
                  type="button"
                  onclick='openFicheModal(${jsAttr(f._key)})'
                  class="inline-flex items-center gap-1 text-xs font-bold text-cyan-400 hover:text-cyan-300 transition cursor-pointer ml-auto"
                >
                  <span>Détails &amp; notions</span>
                  <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </article>
          `;
        }).join("");
      }
      if (appState.viewMode === "table" && tableBody) {
        tableBody.innerHTML = filtered.map(f => {
          const cfg = getThemeConfig(f.theme_bo);
          const linkedDnb = getLinkedDNBForFiche(f);
          const tlsCell = f.toulouseItems.length > 0
            ? f.toulouseItems.map(item => `
                <div class="flex flex-wrap items-center gap-1.5 mb-1.5 last:mb-0">
                  ${item.pdf ? `<a href="${escapeHtml(item.pdf)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[11px] font-bold">PDF</a>` : ""}
                  ${item.video ? `
                    <div class="inline-flex items-center rounded-lg overflow-hidden border border-sky-500/30">
                      <button type="button" onclick='openVideoModal(${jsAttr(item.video)}, ${jsAttr(item.titre)}, "Académie de Toulouse", ${jsAttr(item.video)})' class="inline-flex items-center gap-1 px-2 py-1 bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 text-[11px] font-bold cursor-pointer">Vidéo</button>
                      <a href="${escapeHtml(item.video)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center px-1.5 py-1 bg-sky-500/10 hover:bg-sky-500/25 text-sky-400 border-l border-sky-500/30" title="Ouvrir la vidéo Toulouse sur Tube"><i data-lucide="external-link" class="w-3 h-3"></i></a>
                    </div>
                  ` : ""}
                </div>
              `).join("")
            : `<span class="text-xs ink-muted">—</span>`;
          const bdxCell = f.bordeaux.length > 0
            ? `<div class="space-y-1.5">
                ${f.bordeaux.map(b => `
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="ink-secondary truncate max-w-[200px]" title="${escapeHtml(b.titre)}">${escapeHtml(b.titre)}</span>
                    <div class="flex items-center gap-1 shrink-0">
                      ${b.pdf ? `<a href="${escapeHtml(b.pdf)}" target="_blank" rel="noopener noreferrer" class="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[10px] font-bold">PDF</a>` : ""}
                      ${b.video ? `
                        <div class="inline-flex items-center rounded-lg overflow-hidden border border-emerald-500/30">
                          <button type="button" onclick='openVideoModal(${jsAttr(b.video)}, ${jsAttr(b.titre)}, "Académie de Bordeaux", ${jsAttr(b.video_page || b.video)})' class="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-[10px] font-bold cursor-pointer" title="Lire la capsule vidéo Bordeaux dans le lecteur intégré">${b.duree ? escapeHtml(b.duree) : "Vidéo"}</button>
                          <a href="${escapeHtml(b.video_page || b.video)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center px-1 py-0.5 bg-emerald-500/10 hover:bg-emerald-500/25 text-emerald-400 border-l border-emerald-500/30" title="Ouvrir la vidéo Bordeaux dans un nouvel onglet"><i data-lucide="external-link" class="w-2.5 h-2.5"></i></a>
                        </div>
                      ` : ""}
                    </div>
                  </div>
                `).join("")}
              </div>`
            : `<span class="text-xs ink-muted">—</span>`;
          const actCell = f.activites.length > 0
            ? `<div class="space-y-1.5">
                ${f.activites.map(act => `
                  <div class="text-xs" title="${escapeHtml(act.description || act.label)}">
                    ${act.url
                      ? `<a href="${escapeHtml(act.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-bold text-violet-400 hover:underline">
                          <span>${escapeHtml(act.label || act.type)}</span>
                          <i data-lucide="external-link" class="w-3 h-3"></i>
                        </a>`
                      : `<span class="font-bold text-violet-400">${escapeHtml(act.label || act.type)}</span>`
                    }
                    ${act.description ? `<p class="text-[11px] ink-muted line-clamp-2">${escapeHtml(act.description)}</p>` : ""}
                  </div>
                `).join("")}
              </div>`
            : `<span class="text-xs ink-muted">—</span>`;
          return `
            <tr class="hover:bg-cyan-500/5 transition align-top">
              <td class="py-3.5 px-4 max-w-xs">
                <span class="inline-block px-2 py-0.5 rounded text-[10px] font-bold mb-1.5 ${cfg.badgeClass}">${escapeHtml(cfg.shortLabel)}</span>
                <div class="font-bold ink-main text-sm">${escapeHtml(f.titre)}</div>
                ${f.sous_theme_bo ? `<div class="text-xs ink-muted mt-0.5">${escapeHtml(f.sous_theme_bo)}</div>` : ""}
              </td>
              <td class="py-3.5 px-4">${tlsCell}</td>
              <td class="py-3.5 px-4">${bdxCell}</td>
              <td class="py-3.5 px-4 max-w-xs">${actCell}</td>
              <td class="py-3.5 px-4 text-right whitespace-nowrap">
                <div class="flex flex-col items-end gap-1.5">
                  ${linkedDnb.length > 0 ? `
                    <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-400/30 text-[11px] font-bold">
                      ${linkedDnb.length} DNB
                    </span>
                  ` : ""}
                  <button
                    type="button"
                    onclick='openFicheModal(${jsAttr(f._key)})'
                    class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg tech-subtle hover:border-cyan-400/50 text-xs font-bold text-cyan-400 cursor-pointer"
                  >
                    <span>Ouvrir</span>
                    <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join("");
      }
      refreshIcons();
    }
    function populateDnbFilters() {
      const fillSelect = (id, label, values, sortDesc = false) => {
        const sel = document.getElementById(id);
        if (!sel) return;
        const prev = sel.value;
        const unique = Array.from(new Set(values.filter(Boolean))).sort((a, b) =>
          sortDesc ? b.localeCompare(a, "fr", { numeric: true }) : a.localeCompare(b, "fr", { numeric: true })
        );
        sel.innerHTML = `<option value="">${label}</option>` + unique.map(v =>
          `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`
        ).join("");
        if (unique.includes(prev)) sel.value = prev;
      };
      fillSelect("dnb-filter-annee", "Toutes les années", appState.sujets.map(s => s.annee), true);
      fillSelect("dnb-filter-session", "Toutes les sessions", appState.sujets.map(s => s.session), false);
      fillSelect("dnb-filter-theme", "Tous les thèmes", appState.sujets.map(s => s.theme_principal), false);
    }
    function handleDnbSearch(val) {
      appState.dnbSearch = val;
      const clearBtn = document.getElementById("dnb-search-clear");
      if (clearBtn) clearBtn.classList.toggle("hidden", !val.trim());
      renderSujets();
    }
    function clearDnbSearch() {
      const input = document.getElementById("dnb-search-input");
      if (input) input.value = "";
      handleDnbSearch("");
    }
    function resetDnbFilters() {
      appState.dnbSearch = "";
      const ids = ["dnb-search-input", "dnb-filter-annee", "dnb-filter-session", "dnb-filter-theme"];
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = "";
      });
      ["dnb-only-sujet", "dnb-only-annexe", "dnb-only-corrige", "dnb-only-bareme"].forEach(id => {
        const cb = document.getElementById(id);
        if (cb) cb.checked = false;
      });
      document.getElementById("dnb-search-clear")?.classList.add("hidden");
      renderSujets();
    }
    function getFilteredSujets() {
      const q = normStr(appState.dnbSearch);
      const annee = document.getElementById("dnb-filter-annee")?.value || "";
      const session = document.getElementById("dnb-filter-session")?.value || "";
      const theme = document.getElementById("dnb-filter-theme")?.value || "";
      const onlySujet = Boolean(document.getElementById("dnb-only-sujet")?.checked);
      const onlyAnnexe = Boolean(document.getElementById("dnb-only-annexe")?.checked);
      const onlyCorrige = Boolean(document.getElementById("dnb-only-corrige")?.checked);
      const onlyBareme = Boolean(document.getElementById("dnb-only-bareme")?.checked);
      return appState.sujets.filter(s => {
        if (annee && s.annee !== annee) return false;
        if (session && s.session !== session) return false;
        if (theme && s.theme_principal !== theme) return false;
        if (onlySujet && !s.url_sujet) return false;
        if (onlyAnnexe && !s.url_annexe) return false;
        if (onlyCorrige && !s.url_corrige) return false;
        if (onlyBareme && !s.url_bareme) return false;
        if (!q) return true;
        const linkedFiches = getLinkedFichesForSujet(s);
        const fichesText = linkedFiches.map(f => `${f.titre} ${f.sous_theme_bo}`).join(" ");
        const haystack = normStr(
          `${s.titre} ${s.annee} ${s.session} ${s.serie} ${s.theme_principal} ${s.sous_theme_bo} ${s.description} ${s.mots_cles.join(" ")} ${(s.connaissances_dnb || []).join(" ")} ${fichesText}`
        );
        return haystack.includes(q);
      });
    }
    function renderSujets() {
      if (appState.loading) return;
      const filtered = getFilteredSujets();
      const summary = document.getElementById("dnb-results-summary");
      const container = document.getElementById("dnb-grid-container");
      if (summary) {
        summary.innerHTML = `Affichage de <strong class="ink-main">${filtered.length}</strong> sujet${filtered.length > 1 ? "s" : ""} DNB sur <strong class="ink-main">${appState.sujets.length}</strong>`;
      }
      if (!container) return;
      if (filtered.length === 0) {
        container.innerHTML = `
          <div class="col-span-full tech-card rounded-2xl p-10 text-center space-y-3">
            <i data-lucide="file-search" class="w-9 h-9 ink-muted mx-auto"></i>
            <p class="text-sm font-bold ink-main">Aucune annale DNB ne correspond à vos critères.</p>
            <button type="button" onclick="resetDnbFilters()" class="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer">
              Réinitialiser les filtres
            </button>
          </div>
        `;
        refreshIcons();
        return;
      }
      container.innerHTML = filtered.map(sujet => {
        const linkedFiches = getLinkedFichesForSujet(sujet);
        const metaParts = [sujet.annee, sujet.session, sujet.serie].filter(Boolean);
        const tagItems = [];
        const seenTags = new Set();
        (sujet.connaissances_dnb || []).forEach(k => {
          const nk = normStr(k);
          if (nk && !seenTags.has(nk)) {
            seenTags.add(nk);
            tagItems.push({ label: k, isConnaissance: true });
          }
        });
        (sujet.mots_cles || []).forEach(k => {
          const nk = normStr(k);
          if (nk && !seenTags.has(nk)) {
            seenTags.add(nk);
            tagItems.push({ label: k, isConnaissance: false });
          }
        });
        return `
          <article class="tech-card tech-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4 min-w-0">
            <div class="space-y-3 min-w-0">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-400 border border-cyan-400/30 text-[11px] font-bold">
                  <i data-lucide="calendar" class="w-3 h-3"></i>
                  <span>${escapeHtml(metaParts.join(" · ") || "Session DNB")}</span>
                </span>
                ${sujet.bareme ? `
                  <span class="px-2 py-0.5 rounded-md tech-subtle text-[11px] font-mono-tech font-semibold ink-secondary">
                    ${escapeHtml(sujet.bareme)}
                  </span>
                ` : ""}
              </div>
              <div class="space-y-1">
                <h2 class="text-base sm:text-lg font-bold ink-main leading-snug break-words">
                  ${escapeHtml(sujet.titre)}
                </h2>
                ${sujet.theme_principal ? `
                  <p class="text-xs font-semibold text-sky-400">${escapeHtml(sujet.theme_principal)}</p>
                ` : ""}
              </div>
              ${sujet.description ? `
                <p class="text-xs ink-secondary leading-relaxed line-clamp-3">
                  ${escapeHtml(sujet.description)}
                </p>
              ` : ""}
              ${tagItems.length > 0 ? `
                <div class="flex flex-wrap gap-1.5 pt-0.5">
                  ${tagItems.slice(0, 6).map(t => `
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                      t.isConnaissance
                        ? "bg-cyan-500/10 text-cyan-300 border border-cyan-400/25"
                        : "tech-subtle ink-muted"
                    }">
                      ${escapeHtml(t.label)}
                    </span>
                  `).join("")}
                  ${tagItems.length > 6 ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold tech-subtle ink-muted">+${tagItems.length - 6}</span>` : ""}
                </div>
              ` : ""}
            </div>
            <div class="space-y-3 pt-3 border-t border-slate-700/30">
              <!-- Boutons directs Sujet / Annexe / Corrigé / Barème -->
              <div class="flex flex-wrap gap-1.5">
                ${sujet.url_sujet ? `
                  <a
                    href="${escapeHtml(sujet.url_sujet)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/30 text-xs font-bold transition"
                  >
                    <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                    <span>Sujet</span>
                  </a>
                ` : ""}
                ${sujet.url_annexe ? `
                  <a
                    href="${escapeHtml(sujet.url_annexe)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-500/20 hover:bg-slate-500/30 ink-secondary border border-slate-400/30 text-xs font-bold transition"
                  >
                    <i data-lucide="paperclip" class="w-3.5 h-3.5"></i>
                    <span>Annexe</span>
                  </a>
                ` : ""}
                ${sujet.url_corrige ? `
                  <a
                    href="${escapeHtml(sujet.url_corrige)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/30 text-xs font-bold transition"
                  >
                    <i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i>
                    <span>Corrigé</span>
                  </a>
                ` : ""}
                ${sujet.url_bareme ? `
                  <a
                    href="${escapeHtml(sujet.url_bareme)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 text-xs font-bold transition"
                  >
                    <i data-lucide="clipboard-list" class="w-3.5 h-3.5"></i>
                    <span>Barème</span>
                  </a>
                ` : ""}
              </div>
              <!-- Fiches liées & Détails -->
              <div class="flex items-center justify-between gap-2">
                ${linkedFiches.length > 0 ? `
                  <button
                    type="button"
                    onclick='openDNBModal(${jsAttr(sujet._key)})'
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/30 text-[11px] font-bold transition cursor-pointer"
                  >
                    <i data-lucide="layers" class="w-3.5 h-3.5"></i>
                    <span>${linkedFiches.length} fiche${linkedFiches.length > 1 ? "s" : ""} liée${linkedFiches.length > 1 ? "s" : ""}</span>
                  </button>
                ` : `
                  <span class="text-[11px] ink-muted">Annale officielle</span>
                `}
                <button
                  type="button"
                  onclick='openDNBModal(${jsAttr(sujet._key)})'
                  class="inline-flex items-center gap-1 text-xs font-bold text-cyan-400 hover:text-cyan-300 transition cursor-pointer ml-auto"
                >
                  <span>Détails</span>
                  <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          </article>
        `;
      }).join("");
      refreshIcons();
    }
    function buildVideoEmbedHtml(rawUrl, fallbackPageUrl) {
      const url = String(rawUrl || "").trim();
      const lower = url.toLowerCase();
      if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(lower)) {
        const podEmbedFallback = fallbackPageUrl && /podeduc\.apps\.education\.fr\/video\//i.test(fallbackPageUrl)
          ? (fallbackPageUrl.includes("?") ? `${fallbackPageUrl}&is_iframe=true` : `${fallbackPageUrl}?is_iframe=true`)
          : "";
        return {
          isHtml5: true,
          html: `
            <video
              id="mv-html5-video"
              controls
              autoplay
              playsinline
              class="w-full h-full bg-black"
              onerror="${podEmbedFallback ? `switchVideoToIframe(${jsAttr(podEmbedFallback)})` : ""}"
            >
              <source src="${escapeHtml(url)}" type="video/mp4" />
              Votre navigateur ne supporte pas la lecture vidéo HTML5.
            </video>
          `
        };
      }
      if (/podeduc\.apps\.education\.fr\/video\//i.test(url)) {
        const embedUrl = /is_iframe=true/i.test(url)
          ? url
          : (url.includes("?") ? `${url}&is_iframe=true` : `${url}?is_iframe=true`);
        return {
          isHtml5: false,
          html: `<iframe src="${escapeHtml(embedUrl)}" class="w-full h-full border-0" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        };
      }
      if (/tube[^/]*\.apps\.education\.fr\/(?:w|videos\/watch)\//i.test(url)) {
        const embedUrl = url.replace(/\/(?:w|videos\/watch)\//i, "/videos/embed/");
        return {
          isHtml5: false,
          html: `<iframe src="${escapeHtml(embedUrl)}" class="w-full h-full border-0" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        };
      }
      const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
      if (ytMatch) {
        return {
          isHtml5: false,
          html: `<iframe src="https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1" class="w-full h-full border-0" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        };
      }
      const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
      if (vimeoMatch) {
        return {
          isHtml5: false,
          html: `<iframe src="https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1" class="w-full h-full border-0" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        };
      }
      const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
      if (driveMatch) {
        return {
          isHtml5: false,
          html: `<iframe src="https://drive.google.com/file/d/${driveMatch[1]}/preview" class="w-full h-full border-0" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        };
      }
      return {
        isHtml5: false,
        html: `<iframe src="${escapeHtml(url)}" class="w-full h-full border-0" allow="autoplay; fullscreen" allowfullscreen></iframe>`
      };
    }
    function switchVideoToIframe(iframeUrl) {
      const container = document.getElementById("mv-player-container");
      const speedCtrl = document.getElementById("mv-speed-controls");
      if (speedCtrl) speedCtrl.classList.add("hidden");
      if (container && iframeUrl) {
        container.innerHTML = `<iframe src="${escapeHtml(iframeUrl)}" class="w-full h-full border-0" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
      }
    }
    function openVideoModal(videoUrl, title, sourceLabel = "Capsule vidéo", externalUrl = "") {
      const modal = document.getElementById("video-modal");
      const titleEl = document.getElementById("mv-title");
      const sourceEl = document.getElementById("mv-source");
      const playerContainer = document.getElementById("mv-player-container");
      const extLink = document.getElementById("mv-external-link");
      const speedCtrl = document.getElementById("mv-speed-controls");
      if (!modal || !playerContainer || !videoUrl) return;
      if (titleEl) titleEl.textContent = title || "Capsule vidéo";
      if (sourceEl) sourceEl.textContent = sourceLabel;
      if (extLink) extLink.href = externalUrl || videoUrl;
      const embed = buildVideoEmbedHtml(videoUrl, externalUrl || videoUrl);
      playerContainer.innerHTML = embed.html;
      if (speedCtrl) {
        speedCtrl.classList.toggle("hidden", !embed.isHtml5);
        speedCtrl.classList.toggle("flex", embed.isHtml5);
      }
      if (embed.isHtml5) {
        setVideoPlaybackSpeed(appState.videoPlaybackSpeed || 1);
      }
      modal.classList.remove("hidden");
      refreshIcons();
    }
    function setVideoPlaybackSpeed(rate) {
      appState.videoPlaybackSpeed = rate;
      const vid = document.getElementById("mv-html5-video");
      if (vid) vid.playbackRate = rate;
      document.querySelectorAll(".mv-speed-btn").forEach(btn => {
        const s = parseFloat(btn.getAttribute("data-video-speed"));
        btn.className = s === rate
          ? "mv-speed-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-cyan-500 text-slate-950 cursor-pointer"
          : "mv-speed-btn px-2.5 py-1 rounded-lg text-xs font-semibold tech-subtle ink-secondary cursor-pointer";
      });
    }
    function closeVideoModal() {
      const modal = document.getElementById("video-modal");
      const playerContainer = document.getElementById("mv-player-container");
      const vid = document.getElementById("mv-html5-video");
      if (vid) {
        vid.pause();
        vid.removeAttribute("src");
        vid.load();
      }
      if (playerContainer) playerContainer.innerHTML = "";
      if (modal) modal.classList.add("hidden");
    }
    function openFicheModal(ficheKey) {
      const fiche = appState.fiches.find(f => f._key === ficheKey);
      if (!fiche) return;
      const modal = document.getElementById("fiche-modal");
      const cfg = getThemeConfig(fiche.theme_bo);
      const themeBadge = document.getElementById("mf-theme-badge");
      if (themeBadge) {
        themeBadge.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold ${cfg.badgeClass}`;
        themeBadge.textContent = cfg.shortLabel;
      }
      const titleEl = document.getElementById("mf-title");
      if (titleEl) titleEl.textContent = fiche.titre;
      const subEl = document.getElementById("mf-subtheme");
      if (subEl) {
        if (fiche.sous_theme_bo) {
          subEl.textContent = fiche.sous_theme_bo;
          subEl.classList.remove("hidden");
        } else {
          subEl.classList.add("hidden");
        }
      }
      const descBox = document.getElementById("mf-desc-box");
      if (descBox) {
        if (fiche.description) {
          descBox.textContent = fiche.description;
          descBox.classList.remove("hidden");
        } else {
          descBox.classList.add("hidden");
        }
      }
      const kwSection = document.getElementById("mf-keywords-section");
      const kwContainer = document.getElementById("mf-keywords");
      if (kwSection && kwContainer) {
        if (fiche.mots_cles.length > 0) {
          kwSection.classList.remove("hidden");
          kwContainer.innerHTML = fiche.mots_cles.map(k => `
            <span class="px-2.5 py-1 rounded-lg text-xs font-semibold tech-subtle ink-secondary">
              ${escapeHtml(k)}
            </span>
          `).join("");
        } else {
          kwSection.classList.add("hidden");
        }
      }
      const tlsSection = document.getElementById("mf-toulouse-section");
      const tlsList = document.getElementById("mf-toulouse-list");
      if (tlsSection && tlsList) {
        if (fiche.toulouseItems.length > 0) {
          tlsSection.classList.remove("hidden");
          tlsList.innerHTML = fiche.toulouseItems.map(item => `
            <div class="p-3 rounded-xl tech-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span class="text-sm font-semibold ink-main">${escapeHtml(item.titre)}</span>
              <div class="flex items-center gap-2 shrink-0">
                ${item.pdf ? `
                  <a href="${escapeHtml(item.pdf)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-bold transition">
                    <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                    <span>Fiche PDF</span>
                  </a>
                ` : ""}
                ${item.video ? `
                  <div class="inline-flex items-center rounded-lg overflow-hidden border border-sky-500/30">
                    <button type="button" onclick='openVideoModal(${jsAttr(item.video)}, ${jsAttr(item.titre)}, "Académie de Toulouse", ${jsAttr(item.video)})' class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 text-xs font-bold transition cursor-pointer">
                      <i data-lucide="play" class="w-3.5 h-3.5"></i>
                      <span>Capsule vidéo</span>
                    </button>
                    <a href="${escapeHtml(item.video)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sky-500/10 hover:bg-sky-500/25 text-sky-400 border-l border-sky-500/30 text-xs font-bold transition" title="Ouvrir directement la vidéo Toulouse sur Tube">
                      <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                    </a>
                  </div>
                ` : ""}
              </div>
            </div>
          `).join("");
        } else {
          tlsSection.classList.add("hidden");
        }
      }
      const bdxSection = document.getElementById("mf-bordeaux-section");
      const bdxList = document.getElementById("mf-bordeaux-list");
      if (bdxSection && bdxList) {
        if (fiche.bordeaux.length > 0) {
          bdxSection.classList.remove("hidden");
          bdxList.innerHTML = fiche.bordeaux.map(b => `
            <div class="p-3 rounded-xl tech-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span class="text-sm font-semibold ink-main">${escapeHtml(b.titre)}</span>
              <div class="flex items-center gap-2 shrink-0">
                ${b.pdf ? `
                  <a href="${escapeHtml(b.pdf)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-bold transition">
                    <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                    <span>Fiche PDF</span>
                  </a>
                ` : ""}
                ${b.video ? `
                  <div class="inline-flex items-center rounded-lg overflow-hidden border border-emerald-500/30">
                    <button type="button" onclick='openVideoModal(${jsAttr(b.video)}, ${jsAttr(b.titre)}, "Académie de Bordeaux", ${jsAttr(b.video_page || b.video)})' class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-bold transition cursor-pointer" title="Lire la capsule vidéo Bordeaux dans le lecteur intégré">
                      <i data-lucide="play" class="w-3.5 h-3.5"></i>
                      <span>${b.duree ? `Vidéo (${escapeHtml(b.duree)})` : "Capsule vidéo"}</span>
                    </button>
                    <a href="${escapeHtml(b.video_page || b.video)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/25 text-emerald-400 border-l border-emerald-500/30 text-xs font-bold transition" title="Ouvrir directement la vidéo Bordeaux dans un nouvel onglet">
                      <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                    </a>
                  </div>
                ` : ""}
              </div>
            </div>
          `).join("");
        } else {
          bdxSection.classList.add("hidden");
        }
      }
      const actSection = document.getElementById("mf-activites-section");
      const actList = document.getElementById("mf-activites-list");
      if (actSection && actList) {
        if (fiche.activites.length > 0) {
          actSection.classList.remove("hidden");
          actList.innerHTML = fiche.activites.map(act => {
            const iconName = getActivityIconName(act.type);
            return `
              <div class="p-3.5 rounded-xl bg-violet-500/10 border border-violet-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="space-y-1 min-w-0">
                  <div class="flex items-center gap-2 text-sm font-bold text-violet-300">
                    <i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i>
                    <span>${escapeHtml(act.label || act.type)}</span>
                  </div>
                  ${act.description ? `<p class="text-xs ink-secondary leading-relaxed">${escapeHtml(act.description)}</p>` : ""}
                </div>
                ${act.url ? `
                  <a href="${escapeHtml(act.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs font-bold transition shrink-0">
                    <span>Accéder à l'activité</span>
                    <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                  </a>
                ` : ""}
              </div>
            `;
          }).join("");
        } else {
          actSection.classList.add("hidden");
        }
      }
      const dnbContainer = document.getElementById("mf-linked-dnb-cards");
      if (dnbContainer) {
        const linkedDnb = getLinkedDNBForFiche(fiche);
        if (linkedDnb.length === 0) {
          dnbContainer.innerHTML = `<p class="col-span-full text-xs ink-muted italic">Aucune annale DNB reliée à cette thématique.</p>`;
        } else {
          dnbContainer.innerHTML = linkedDnb.map(d => {
            const matchedNotions = getMatchedConnaissances(fiche, d);
            return `
              <button
                type="button"
                onclick='closeFicheModal(); openDNBModal(${jsAttr(d._key)})'
                class="text-left rounded-xl tech-subtle hover:border-cyan-400/50 p-3 space-y-1.5 transition cursor-pointer"
              >
                <div class="text-[11px] font-bold text-cyan-400">
                  ${escapeHtml([d.annee, d.session, d.serie].filter(Boolean).join(" · "))}
                </div>
                <div class="text-xs font-bold ink-main leading-snug">
                  ${escapeHtml(d.titre)}
                </div>
                ${matchedNotions.length > 0 ? `
                  <div class="flex flex-wrap gap-1 pt-0.5">
                    ${matchedNotions.slice(0, 3).map(n => `
                      <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-400/25">
                        ${escapeHtml(n)}
                      </span>
                    `).join("")}
                    ${matchedNotions.length > 3 ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold tech-subtle ink-muted">+${matchedNotions.length - 3}</span>` : ""}
                  </div>
                ` : ""}
              </button>
            `;
          }).join("");
        }
      }
      if (modal) modal.classList.remove("hidden");
      refreshIcons();
    }
    function closeFicheModal() {
      document.getElementById("fiche-modal")?.classList.add("hidden");
    }
    function openDNBModal(sujetKey) {
      const sujet = appState.sujets.find(s => s._key === sujetKey);
      if (!sujet) return;
      const modal = document.getElementById("dnb-modal");
      const metaEl = document.getElementById("md-meta");
      const titleEl = document.getElementById("md-title");
      const themeEl = document.getElementById("md-theme");
      const descEl = document.getElementById("md-desc");
      const actionsEl = document.getElementById("md-actions");
      if (metaEl) {
        const parts = [sujet.annee, sujet.session, sujet.serie, sujet.bareme].filter(Boolean);
        metaEl.textContent = parts.join(" · ");
      }
      if (titleEl) titleEl.textContent = sujet.titre;
      if (themeEl) themeEl.textContent = [sujet.theme_principal, sujet.sous_theme_bo].filter(Boolean).join(" — ");
      if (descEl) {
        if (sujet.description) {
          descEl.textContent = sujet.description;
          descEl.classList.remove("hidden");
        } else {
          descEl.classList.add("hidden");
        }
      }
      if (actionsEl) {
        const btns = [];
        if (sujet.url_sujet) {
          btns.push(`
            <a href="${escapeHtml(sujet.url_sujet)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition">
              <i data-lucide="file-text" class="w-4 h-4"></i>
              <span>Sujet PDF</span>
            </a>
          `);
        }
        if (sujet.url_annexe) {
          btns.push(`
            <a href="${escapeHtml(sujet.url_annexe)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl tech-subtle hover:border-slate-400 ink-main text-xs font-bold transition">
              <i data-lucide="paperclip" class="w-4 h-4"></i>
              <span>Annexe PDF</span>
            </a>
          `);
        }
        if (sujet.url_corrige) {
          btns.push(`
            <a href="${escapeHtml(sujet.url_corrige)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition">
              <i data-lucide="check-circle-2" class="w-4 h-4"></i>
              <span>Corrigé PDF</span>
            </a>
          `);
        }
        if (sujet.url_bareme) {
          btns.push(`
            <a href="${escapeHtml(sujet.url_bareme)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition">
              <i data-lucide="clipboard-list" class="w-4 h-4"></i>
              <span>Barème PDF</span>
            </a>
          `);
        }
        actionsEl.innerHTML = btns.join("");
      }
      const kwBox = document.getElementById("md-keywords-box");
      const kwEl = document.getElementById("md-keywords");
      if (kwBox && kwEl) {
        const modalTags = [];
        const seenModalTags = new Set();
        (sujet.connaissances_dnb || []).forEach(k => {
          const nk = normStr(k);
          if (nk && !seenModalTags.has(nk)) {
            seenModalTags.add(nk);
            modalTags.push({ label: k, isConnaissance: true });
          }
        });
        (sujet.mots_cles || []).forEach(k => {
          const nk = normStr(k);
          if (nk && !seenModalTags.has(nk)) {
            seenModalTags.add(nk);
            modalTags.push({ label: k, isConnaissance: false });
          }
        });
        if (modalTags.length > 0) {
          kwBox.classList.remove("hidden");
          kwEl.innerHTML = modalTags.map(t => `
            <span class="px-2.5 py-1 rounded-lg text-xs font-semibold ${
              t.isConnaissance
                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-400/30"
                : "tech-subtle ink-secondary"
            }">
              ${escapeHtml(t.label)}
            </span>
          `).join("");
        } else {
          kwBox.classList.add("hidden");
        }
      }
      const relatedBox = document.getElementById("md-related-box");
      const relatedList = document.getElementById("md-related-list");
      if (relatedBox && relatedList) {
        const linkedFiches = getLinkedFichesForSujet(sujet);
        if (linkedFiches.length === 0) {
          relatedBox.classList.add("hidden");
        } else {
          relatedBox.classList.remove("hidden");
          relatedList.innerHTML = linkedFiches.map(f => {
            const cfg = getThemeConfig(f.theme_bo);
            const matchedNotions = getMatchedConnaissances(f, sujet);
            // Mots-clés
            const kwHtml = f.mots_cles && f.mots_cles.length > 0
              ? f.mots_cles.map(k => `
                <span class="px-2 py-0.5 rounded text-[10px] font-semibold tech-subtle ink-secondary">
                  ${escapeHtml(k)}
                </span>
              `).join("")
              : "";
            // Ressources Toulouse
            const tlsHtml = f.toulouseItems && f.toulouseItems.length > 0
              ? `
                <div class="space-y-2.5 mt-2">
                  <h3 class="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                    <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                    <span>Académie de Toulouse</span>
                  </h3>
                  <div class="space-y-2">
                    ${f.toulouseItems.map(item => `
                      <div class="p-3 rounded-xl tech-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <span class="text-sm font-semibold ink-main">${escapeHtml(item.titre)}</span>
                        <div class="flex items-center gap-2 shrink-0">
                          ${item.pdf ? `
                            <a href="${escapeHtml(item.pdf)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[10px] font-bold transition">
                              <i data-lucide="file-text" class="w-3 h-3"></i>
                              <span>PDF Toulouse</span>
                            </a>
                          ` : ""}
                          ${item.video ? `
                            <button type="button" onclick='openVideoModal(${jsAttr(item.video)}, ${jsAttr(item.titre)}, "Académie de Toulouse", ${jsAttr(item.video)})' class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 border border-sky-500/30 text-[10px] font-bold transition cursor-pointer">
                              <i data-lucide="play" class="w-3 h-3"></i>
                              <span>Vidéo Toulouse</span>
                            </button>
                          ` : ""}
                        </div>
                      </div>
                    `).join("")}
                  </div>
                </div>
              `
              : "";
            // Ressources Bordeaux
            const bdxHtml = f.bordeaux && f.bordeaux.length > 0
              ? `
                <div class="space-y-2.5 mt-2">
                  <h3 class="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <i data-lucide="video" class="w-3.5 h-3.5"></i>
                    <span>Académie de Bordeaux</span>
                  </h3>
                  <div class="space-y-2">
                    ${f.bordeaux.map(b => `
                      <div class="p-3 rounded-xl tech-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <span class="text-sm font-semibold ink-main">${escapeHtml(b.titre)}</span>
                        <div class="flex items-center gap-2 shrink-0">
                          ${b.pdf ? `
                            <a href="${escapeHtml(b.pdf)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[10px] font-bold transition">
                              <i data-lucide="file-text" class="w-3 h-3"></i>
                              <span>PDF Bordeaux</span>
                            </a>
                          ` : ""}
                          ${b.video ? `
                            <button type="button" onclick='openVideoModal(${jsAttr(b.video)}, ${jsAttr(b.titre)}, "Académie de Bordeaux", ${jsAttr(b.video_page || b.video)})' class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold transition cursor-pointer" title="Lire la capsule vidéo Bordeaux">
                              <i data-lucide="play" class="w-3 h-3"></i>
                              <span>${b.duree ? `Vidéo (${escapeHtml(b.duree)})` : "Vidéo Bordeaux"}</span>
                            </button>
                          ` : ""}
                        </div>
                      </div>
                    `).join("")}
                  </div>
                </div>
              `
              : "";
            // Activités
            const actHtml = f.activites && f.activites.length > 0
              ? f.activites.map(act => {
                const iconName = getActivityIconName(act.type);
                return `
                  <div class="mt-2 p-2 rounded-lg bg-violet-500/10 border border-violet-500/25">
                    <div class="flex items-center gap-2 text-xs font-bold text-violet-300 mb-1">
                      <i data-lucide="${iconName}" class="w-3 h-3 shrink-0"></i>
                      <span>${escapeHtml(act.label || act.type)}</span>
                    </div>
                    ${act.description ? `<p class="text-[10px] ink-secondary leading-relaxed mb-2">${escapeHtml(act.description)}</p>` : ""}
                    ${act.url ? `
                      <a href="${escapeHtml(act.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-[10px] font-bold transition">
                        <span>Accéder</span>
                        <i data-lucide="external-link" class="w-3 h-3"></i>
                      </a>
                    ` : ""}
                  </div>
                `;
              }).join("")
              : "";
            return `
              <div class="rounded-xl tech-subtle p-3 space-y-3 border border-slate-700/30 transition hover:border-cyan-400/50">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0 space-y-1">
                    <div class="flex items-center gap-1.5">
                      <span class="text-[10px] font-bold text-cyan-400">${escapeHtml(cfg.shortLabel)}</span>
                      ${matchedNotions.length > 0 ? `
                        <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-400/25">
                          ${matchedNotions.length} notion${matchedNotions.length > 1 ? "s" : ""}
                        </span>
                      ` : ""}
                    </div>
                    <div class="text-xs font-bold ink-main leading-snug">${escapeHtml(f.titre)}</div>
                    ${f.description ? `<p class="text-[11px] ink-secondary leading-relaxed mt-1 line-clamp-2">${escapeHtml(f.description)}</p>` : ""}
                  </div>
                  <button
                    type="button"
                    onclick='closeDNBModal(); openFicheModal(${jsAttr(f._key)})'
                    class="w-8 h-8 rounded-xl tech-subtle ink-secondary hover:ink-main flex items-center justify-center shrink-0 cursor-pointer transition"
                    title="Ouvrir la fiche complète"
                  >
                    <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                  </button>
                </div>
                ${kwHtml ? `
                  <div class="flex flex-wrap gap-1 mt-1">
                    <span class="text-[10px] font-bold uppercase tracking-wider ink-muted">Mots-clés</span>
                    <div class="flex flex-wrap gap-1 mt-0.5">${kwHtml}</div>
                  </div>
                ` : ""}
                ${tlsHtml ? `
                  <div class="mt-2">
                    <span class="text-[10px] font-bold uppercase tracking-wider text-sky-400">Académie de Toulouse</span>
                    <div class="mt-1">${tlsHtml}</div>
                  </div>
                ` : ""}
                ${bdxHtml ? `
                  <div class="mt-2">
                    <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Académie de Bordeaux</span>
                    <div class="mt-1">${bdxHtml}</div>
                  </div>
                ` : ""}
                ${actHtml ? `
                  <div class="mt-2 border-t border-slate-700/20 pt-2">
                    <span class="text-[10px] font-bold uppercase tracking-wider text-violet-400">Activités associées</span>
                    <div class="mt-1">${actHtml}</div>
                  </div>
                ` : ""}
                <button
                  type="button"
                  onclick='closeDNBModal(); openFicheModal(${jsAttr(f._key)})'
                  class="mt-2 w-full text-left inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-bold border border-cyan-500/30 transition cursor-pointer"
                >
                  <i data-lucide="chevron-right" class="w-3.5 h-3.5 shrink-0"></i>
                  <span>Voir la fiche complète</span>
                </button>
              </div>
            `;
          }).join("");
        }
      }
      if (modal) modal.classList.remove("hidden");
      refreshIcons();
    }
    function closeDNBModal() {
      document.getElementById("dnb-modal")?.classList.add("hidden");
    }
    document.addEventListener("click", (e) => {
      const wrapper = document.getElementById("sources-dropdown-wrapper");
      const menu = document.getElementById("sources-dropdown-menu");
      if (wrapper && menu && !wrapper.contains(e.target)) {
        menu.classList.add("hidden");
      }
    });
    ["video-modal", "fiche-modal", "dnb-modal"].forEach(id => {
      document.getElementById(id)?.addEventListener("click", (e) => {
        if (e.target.id === id) {
          if (id === "video-modal") closeVideoModal();
          if (id === "fiche-modal") closeFicheModal();
          if (id === "dnb-modal") closeDNBModal();
        }
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeVideoModal();
        closeFicheModal();
        closeDNBModal();
        document.getElementById("sources-dropdown-menu")?.classList.add("hidden");
      }
    });
    window.addEventListener("DOMContentLoaded", () => {
      const textarea = document.getElementById("message-template");
      if (textarea) {
        textarea.value = DEFAULT_MESSAGE_TEMPLATE;
      }
      refreshIcons();
      syncData(false);
    });





