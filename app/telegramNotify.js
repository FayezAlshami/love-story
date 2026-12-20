const TELEGRAM_LIMIT = 4096;
const DIVIDER = "──────────────────────";

function escapeHtml(value) {
  return String(value ?? "—")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function code(value) {
  if (value === undefined || value === null || value === "") return null;
  return `<code>${escapeHtml(value)}</code>`;
}

function row(label, value, asCode = false) {
  if (value === undefined || value === null || value === "") return null;
  const formatted = asCode ? code(value) : escapeHtml(value);
  return `▫️ <b>${escapeHtml(label)}</b>  ${formatted}`;
}

function section(title) {
  return `\n<b>${escapeHtml(title)}</b>`;
}

function boolText(value, yes = "نعم", no = "لا") {
  if (value === undefined || value === null) return null;
  return value ? yes : no;
}

function gpsDeniedReason(reason) {
  const map = {
    denied: "رفض المستخدم إذن الموقع",
    unavailable: "الموقع غير متاح على الجهاز",
    timeout: "انتهى وقت انتظار GPS",
    unsupported: "المتصفح لا يدعم GPS",
    error: "خطأ غير معروف",
  };
  return map[reason] || reason;
}

function buildDeviceSummary(visitor) {
  const ua = visitor.uaParsed || {};
  const hints = visitor.clientHints || {};
  const parts = [
    visitor.deviceType,
    ua.deviceModel || hints.model,
    ua.os,
    ua.osVersion,
    ua.browser,
  ].filter(Boolean);
  return parts.join(" · ");
}

function buildLocationSummary(visitor, ip) {
  const gps = visitor.gps || {};
  const address = visitor.address || {};
  const geo = visitor.geo || {};

  if (gps.granted) {
    const addr =
      gps.address?.displayName ||
      gps.address?.fullAddress ||
      [address.locality, address.governorate, address.country]
        .filter(Boolean)
        .join("، ");
    return {
      text: addr || "موقع GPS دقيق",
      maps: gps.mapsLink,
      precision: `GPS · دقة ~${gps.accuracyMeters}م`,
    };
  }

  const addr =
    address.displayName ||
    [geo.city, geo.region, geo.country].filter(Boolean).join("، ") ||
    "غير معروف";
  return {
    text: addr,
    maps: address.mapsLink,
    precision: "حسب IP (تقريبي)",
  };
}

/**
 * @param {Record<string, unknown>} visitor
 * @param {{ ip?: string, userAgent?: string }} serverMeta
 */
export function formatLoginNotification(visitor, serverMeta = {}) {
  const geo = visitor.geo || {};
  const gps = visitor.gps || {};
  const address = visitor.address || {};
  const screenInfo = visitor.screen || {};
  const viewport = visitor.viewport || {};
  const visualViewport = viewport.visualViewport || {};
  const connection = visitor.connection || {};
  const gpu = visitor.gpu || {};
  const battery = visitor.battery || {};
  const storage = visitor.storage || {};
  const visit = visitor.visit || {};
  const ua = visitor.uaParsed || {};
  const hints = visitor.clientHints || {};
  const syria = visitor.syriaTime || {};
  const media = visitor.media || {};

  const ip = serverMeta.ip || geo.ip;
  const locationSummary = buildLocationSummary(visitor, ip);
  const deviceSummary = buildDeviceSummary(visitor);

  const blocks = [
    "🔐 <b>دخول ناجح</b>",
    '<i>The "You & Me" Project</i>',
    DIVIDER,
    "",
    section("📋 ملخص سريع"),
    row("🕐 التاريخ", syria.date),
    row("⏰ الوقت", `${syria.time} (سوريا)`),
    row("📍 الموقع", `${locationSummary.text} — ${locationSummary.precision}`),
    locationSummary.maps ? row("🗺 الخريطة", locationSummary.maps) : null,
    row("📱 الجهاز", deviceSummary),
    row("🌐 IP", ip, true),
    row("📡 ISP", geo.isp || geo.org),
    "",
    DIVIDER,
    section("📍 الموقع"),
    "",
    gps.granted
      ? "<b>① GPS — دقيق</b>"
      : `<b>① GPS — غير متاح</b>\n<i>${escapeHtml(gpsDeniedReason(gps.reason))}</i>`,
    gps.granted ? row("الدقة", `~${gps.accuracyMeters} متر`) : null,
    gps.granted
      ? row(
          "الإحداثيات",
          `${gps.latitude}, ${gps.longitude}`,
          true,
        )
      : null,
    gps.granted
      ? row(
          "العنوان",
          gps.address?.displayName || gps.address?.fullAddress,
        )
      : null,
    gps.granted ? row("الشارع", gps.address?.street) : null,
    gps.granted
      ? row("الحي / المدينة", gps.address?.locality || gps.address?.city)
      : null,
    gps.granted ? row("المحافظة", gps.address?.governorate) : null,
    gps.granted ? row("الدولة", gps.address?.country) : null,
    gps.granted ? row("Plus Code", gps.address?.plusCode) : null,
    gps.granted ? row("خريطة GPS", gps.mapsLink) : null,
    "",
    "<b>② حسب IP — تقريبي</b>",
    row("IP", ip, true),
    row("المدينة", geo.city),
    row("المحافظة", geo.region),
    row("الدولة", geo.countryCode ? `${geo.country} (${geo.countryCode})` : geo.country),
    row("الرمز البريدي", geo.postal || address.postcode),
    row(
      "الإحداثيات",
      geo.latitude != null && geo.longitude != null
        ? `${geo.latitude}, ${geo.longitude}`
        : null,
      true,
    ),
    row("العنوان", address.displayName || address.fullAddress),
    row("الشارع / الحي", address.street || address.district),
    row("أماكن قريبة", address.nearbyPlaces),
    row("خريطة IP", address.mapsLink),
    row("VPN", boolText(geo.isVpn)),
    row("Proxy", boolText(geo.isProxy)),
    "",
    DIVIDER,
    section("📱 الجهاز"),
    row("النوع", visitor.deviceType),
    row("الماركة", ua.deviceBrand || hints.platform),
    row("الموديل", ua.deviceModel || hints.model),
    row("نظام التشغيل", ua.os),
    row("إصدار النظام", ua.osVersion || hints.platformVersion),
    row("المعمارية", hints.architecture),
    row("الذاكرة", visitor.deviceMemory != null ? `${visitor.deviceMemory} GB` : null),
    row("أنوية المعالج", visitor.hardwareConcurrency),
    row("اللمس", boolText(visitor.touchSupport, "مدعوم", "غير مدعوم")),
    row(
      "البطارية",
      battery.level != null
        ? `${battery.level}%${battery.charging ? " · يشحن" : ""}`
        : null,
    ),
    row("GPU", gpu.renderer),
    "",
    DIVIDER,
    section("🌍 المتصفح"),
    row("المتصفح", ua.browser),
    row("الإصدار", ua.browserVersion),
    row("اللغة", visitor.language),
    row("اللغات", visitor.languages),
    row("User-Agent", serverMeta.userAgent || visitor.userAgent),
    "",
    DIVIDER,
    section("🖥 الشاشة"),
    row(
      "الدقة",
      screenInfo.width && screenInfo.height
        ? `${screenInfo.width}×${screenInfo.height}`
        : null,
    ),
    row(
      "النافذة",
      viewport.innerWidth && viewport.innerHeight
        ? `${viewport.innerWidth}×${viewport.innerHeight}`
        : null,
    ),
    row(
      "Visual Viewport",
      visualViewport.width && visualViewport.height
        ? `${visualViewport.width}×${visualViewport.height}`
        : null,
    ),
    row("Pixel Ratio", viewport.devicePixelRatio),
    row("الوضع", media.prefersColorScheme === "dark" ? "داكن" : "فاتح"),
    "",
    DIVIDER,
    section("🌐 الشبكة"),
    row("الاتصال", connection.effectiveType || connection.type),
    row("السرعة", connection.downlink != null ? `${connection.downlink} Mbps` : null),
    row("RTT", connection.rtt != null ? `${connection.rtt} ms` : null),
    row("ASN", geo.asn),
    row("Hosting", boolText(geo.isHosting)),
    "",
    DIVIDER,
    section("🔗 الزيارة"),
    row("الرابط", visitor.url),
    row("المصدر", visitor.referrer),
    row("عدد الزيارات", visit.visitCount),
    row("Session", visitor.sessionId, true),
    row("UTC", visitor.timestampUtc, true),
    "",
    DIVIDER,
    gps.granted
      ? "<i>📍 الموقع الدقيق من GPS — دقة تصل لعدة أمتار.</i>"
      : "<i>📍 للموقع الدقيق: لازم المستخدم يوافق على إذن الموقع من المتصفح.</i>",
    "<i>إشعار تلقائي — love-story</i>",
  ];

  return blocks.filter(Boolean).join("\n");
}

function splitTelegramMessage(text) {
  if (text.length <= TELEGRAM_LIMIT) return [text];

  const parts = [];
  let remaining = text;

  while (remaining.length > TELEGRAM_LIMIT) {
    let splitAt = remaining.lastIndexOf(DIVIDER, TELEGRAM_LIMIT);
    if (splitAt < TELEGRAM_LIMIT * 0.5) {
      splitAt = remaining.lastIndexOf("\n", TELEGRAM_LIMIT);
    }
    if (splitAt < TELEGRAM_LIMIT * 0.5) splitAt = TELEGRAM_LIMIT;
    parts.push(remaining.slice(0, splitAt).trimEnd());
    remaining = remaining.slice(splitAt).trimStart();
  }

  if (remaining) parts.push(remaining);
  return parts;
}

export async function sendTelegramMessage({ token, chatId, text }) {
  if (!token || !chatId) {
    throw new Error("Telegram credentials are not configured");
  }

  const chunks = splitTelegramMessage(text);

  for (const [index, chunk] of chunks.entries()) {
    const prefix =
      chunks.length > 1 ? `<i>[${index + 1}/${chunks.length}]</i>\n\n` : "";
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: prefix + chunk,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      },
    );

    const payload = await response.json();
    if (!response.ok || !payload.ok) {
      throw new Error(payload.description || "Telegram API request failed");
    }
  }
}
