
const tg = window.Telegram?.WebApp;

if (tg) {
  tg.ready();
  tg.expand();
}

const $ = (id) => document.getElementById(id);

let appData = null;
let busy = false;

function showMessage(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.style.display = "block";
  setTimeout(() => {
    toast.style.display = "none";
  }, 2500);
}

async function api(url, method = "GET", body = null) {
  const headers = {
    "Content-Type": "application/json",
    "X-Telegram-Init-Data": tg?.initData || ""
  };

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Xatolik yuz berdi");
  }

  return data;
}

function updateScreen() {
  if (!appData) return;

  $("coins").textContent = appData.user.coins.toLocaleString("uz-UZ");
  $("username").textContent = appData.user.name;
  $("refs").textContent = appData.user.referrals;
  $("tapReward").textContent = appData.settings.tapReward + " 🪙";
  $("dailyReward").textContent = appData.settings.dailyReward + " 🪙";

  $("profileName").textContent = "Ism: " + appData.user.name;
  $("profileId").textContent = "ID: " + appData.user.id;

  const list = $("giftList");
  list.innerHTML = "";

  appData.gifts.forEach(gift => {
    const item = document.createElement("div");
    item.className = "gift";

    const emoji = document.createElement("span");
    emoji.className = "emoji";
    emoji.textContent = gift.emoji;

    const info = document.createElement("div");
    const title = document.createElement("b");
    title.textContent = gift.title;

    const price = document.createElement("small");
    price.textContent = gift.price.toLocaleString("uz-UZ") + " 🪙";

    info.append(title, price);

    const button = document.createElement("button");
    button.textContent = "Olish";
    button.onclick = () => buyGift(gift.id);

    item.append(emoji, info, button);
    list.appendChild(item);
  });
}

async function loadGame() {
  try {
    if (!tg?.initData) {
      showMessage("O‘yinni Telegram ichidan oching");
      return;
    }

    const start = tg.initDataUnsafe?.start_param || "";
    appData = await api("/api/me?start=" + encodeURIComponent(start));
    updateScreen();
  } catch (error) {
    showMessage(error.message);
  }
}

async function tapCoin() {
  if (busy || !appData) return;

  busy = true;
  $("coin").style.transform = "scale(.94)";

  try {
    const result = await api("/api/tap", "POST");
    appData.user.coins = result.coins;
    updateScreen();
  } catch (error) {
    showMessage(error.message);
  }

  $("coin").style.transform = "";
  busy = false;
}

async function dailyBonus() {
  try {
    const result = await api("/api/daily", "POST");
    appData.user.coins = result.coins;
    updateScreen();
    showMessage("Bonus olindi: +" + result.reward + " 🪙");
  } catch (error) {
    showMessage(error.message);
  }
}

async function buyGift(id) {
  try {
    const result = await api("/api/gift/buy", "POST", {
      giftId: id
    });

    appData.user.coins = result.coins;
    updateScreen();
    showMessage("Sovg‘a xaridi qayd etildi!");
  } catch (error) {
    showMessage(error.message);
  }
}

function shareReferral() {
  if (!appData?.refLink) return;

  const link = appData.refLink;
  const text = "Yumicoin o‘yiniga qo‘shiling!";

  if (tg?.openTelegramLink) {
    tg.openTelegramLink(
      "https://t.me/share/url?url=" +
      encodeURIComponent(link) +
      "&text=" +
      encodeURIComponent(text)
    );
  } else {
    navigator.clipboard?.writeText(link);
    showMessage("Havola nusxalandi");
  }
}

function copyReferral() {
  if (!appData?.refLink) return;

  navigator.clipboard.writeText(appData.refLink)
    .then(() => showMessage("Havola nusxalandi"))
    .catch(() => showMessage("Havolani nusxalab bo‘lmadi"));
}

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(x =>
      x.classList.remove("active")
    );

    document.querySelectorAll(".panel").forEach(x =>
      x.classList.add("hidden")
    );

    button.classList.add("active");
    $(button.dataset.tab).classList.remove("hidden");
  });
});

$("coin").addEventListener("click", tapCoin);
$("daily").addEventListener("click", dailyBonus);
$("taskDaily").addEventListener("click", dailyBonus);
$("share").addEventListener("click", shareReferral);
$("taskShare").addEventListener("click", shareReferral);
$("copyRef").addEventListener("click", copyReferral);

loadGame();

