const THANKS_DIR = "images/special thanks";

const THANKS_LAYERS = [
  [
    {
      name: "Draper Hall",
      credit: "Workshop venue",
      logo: `${THANKS_DIR}/drapertogether.png`,
      url: "https://www.drapertogether.org/",
    },
    {
      name: "Barbican",
      credit: "Plant materials",
      logo: `${THANKS_DIR}/barb.png`,
      url: "https://www.barbican.org.uk/visit/conservatory",
    },
    {
      name: "PlantSocieTree",
      credit: "Plant materials",
      logo: `${THANKS_DIR}/plantsocietree.webp`,
      url: "https://www.plantsocietree.com/",
    },
    {
      name: "Bird & Blend Tea Co.",
      credit: "Tea donations",
      logo: `${THANKS_DIR}/birdandblend.png`,
      url: "https://www.birdandblendtea.com/",
    },
  ],
  [
    {
      name: "Walworth Garden",
      credit: "Plant materials &amp; advice",
      logo: `${THANKS_DIR}/walworthgarden.webp`,
      url: "https://walworthgarden.org.uk/",
    },
  ],
];

const root = document.getElementById("thanks-layers");
if (root) {
  root.innerHTML = THANKS_LAYERS.filter((layer) => layer.length)
    .map(
      (layer) =>
        `<ul class="thanks-list">${layer
          .map((item) => {
            const src = item.logo ? encodeURI(item.logo) : "";
            const logo = src ? `<div class="thanks-logo"><img src="${src}" alt="" /></div>` : "";
            const title = item.name ? `<h3>${item.name}</h3>` : "";
            const headingBlock =
              item.url && item.name
                ? `<a class="thanks-item-link" href="${item.url}" target="_blank" rel="noopener noreferrer">${logo}${title}</a>`
                : `${logo}${title}`;
            return `<li class="thanks-item">
      ${headingBlock}
      ${item.credit ? `<p>${item.credit}</p>` : ""}
    </li>`;
          })
          .join("")}</ul>`,
    )
    .join("");
}