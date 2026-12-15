const categoryQueries = {
  all: 'nature landscape animals art',
  natureza: 'nature landscape',
  anime: 'anime illustration',
  tecnologia: 'technology computer',
  animais: 'animals wildlife',
  carros: 'cars automobile',
  papel: 'wallpaper landscape',
  outro: 'art illustration'
};

const grid = document.getElementById('imageGrid');
const queryInput = document.getElementById('searchInput');
const emptyState = document.getElementById('emptyState');
const viewMoreButton = document.getElementById('viewMore');
const loadMoreSentinel = document.getElementById('loadMoreSentinel');
let activeCategory = 'all';
let currentPage = 1;
let totalPages = 1;
let searchTerm = '';
let isLoading = false;
let requestController = null;
let toastTimer;
let carouselTimer = null;
const heroFallbacks = [
  'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=2400&h=900&q=90',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2400&h=900&q=90',
  'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=2400&h=900&q=90',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=2400&h=900&q=90',
  'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=2400&h=900&q=90',
  'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=2400&h=900&q=90',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2400&h=900&q=90',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=2400&h=900&q=90'
];

function notify(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

function getSearchQuery() {
  const typedQuery = queryInput.value.trim();
  return typedQuery || categoryQueries[activeCategory] || categoryQueries.all;
}

function makeCard(image) {
  const card = document.createElement('article');
  card.className = 'card';

  const imageLink = document.createElement('a');
  imageLink.className = 'image-source';
  imageLink.href = image.foreign_landing_url || image.url || '#';
  imageLink.target = '_blank';
  imageLink.rel = 'noopener noreferrer';
  imageLink.title = 'Abrir a página original da imagem';

  const img = document.createElement('img');
  img.src = image.thumbnail || image.url;
  img.alt = image.title || 'Imagem do Openverse';
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  imageLink.append(img);

  const resolution = document.createElement('span');
  resolution.className = 'resolution';
  resolution.textContent = image.license ? `Licença ${image.license.toUpperCase()}` : 'Openverse';

  const credit = document.createElement('a');
  credit.className = 'image-credit';
  credit.href = image.foreign_landing_url || '#';
  credit.target = '_blank';
  credit.rel = 'noopener noreferrer';
  credit.textContent = image.creator ? `© ${image.creator}` : 'Ver fonte';
  credit.setAttribute('aria-label', `Crédito da imagem: ${image.creator || 'abrir fonte original'}`);

  const download = document.createElement('a');
  download.className = 'download';
  download.href = image.url || image.thumbnail;
  download.setAttribute('download', '');
  download.setAttribute('aria-label', `Baixar imagem: ${image.title || 'imagem'}`);
  download.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 16v4h14v-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>Baixar';
  download.addEventListener('click', async event => {
    event.preventDefault();
    await downloadImage(image);
  });

  card.append(imageLink, resolution, credit, download);
  return card;
}

async function downloadImage(image) {
  const imageUrl = image.url || image.thumbnail;
  const safeName = (image.title || 'imagem-openverse')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase() || 'imagem-openverse';

  try {
    const response = await fetch(imageUrl, { mode: 'cors' });
    if (!response.ok) throw new Error(`Download respondeu ${response.status}`);

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `${safeName}.${getImageExtension(imageUrl, blob.type)}`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
    notify('Download iniciado. Confira a licença antes de reutilizar.');
  } catch (error) {
    console.warn('Download direto indisponível para esta imagem:', error);
    window.open(imageUrl, '_blank', 'noopener,noreferrer');
    notify('A origem bloqueou o download direto. A imagem foi aberta em outra aba.');
  }
}

function getImageExtension(imageUrl, mimeType = '') {
  const match = imageUrl.match(/\.(jpe?g|png|gif|webp|avif)(?:$|[?#])/i);
  if (match) return match[1].toLowerCase().replace('jpeg', 'jpg');
  if (mimeType.includes('png')) return 'png';
  if (mimeType.includes('webp')) return 'webp';
  if (mimeType.includes('gif')) return 'gif';
  return 'jpg';
}

function startHeroCarousel(imageUrls) {
  const carousel = document.getElementById('heroCarousel');
  const usableUrls = [...new Set([...heroFallbacks, ...imageUrls].filter(Boolean))].slice(0, 8);
  if (!carousel || usableUrls.length < 2) return;

  carousel.replaceChildren();
  if (carouselTimer) window.clearInterval(carouselTimer);

  const layers = usableUrls.map((imageUrl, index) => {
    const layer = document.createElement('div');
    layer.className = `hero-slide${index === 0 ? ' active' : ''}`;
    const bannerImage = imageUrl.includes('images.unsplash.com')
      ? imageUrl
      : `${imageUrl}${imageUrl.includes('?') ? '&' : '?'}w=2400&h=900&fit=crop`;
    layer.style.setProperty('--slide-image', `url(${JSON.stringify(bannerImage)})`);
    carousel.append(layer);
    return layer;
  });

  let activeIndex = 0;
  carouselTimer = window.setInterval(() => {
    layers[activeIndex].classList.remove('active');
    activeIndex = (activeIndex + 1) % layers.length;
    layers[activeIndex].classList.add('active');
  }, 4000);
}

function setLoading(loading) {
  isLoading = loading;
  if (loading && currentPage === 1) {
    grid.replaceChildren();
    emptyState.textContent = 'Buscando imagens...';
    emptyState.classList.add('show');
  }
  viewMoreButton.disabled = loading;
  viewMoreButton.textContent = loading ? 'Carregando imagens…' : '';
  viewMoreButton.style.display = 'none';
}

async function searchImages({ append = false } = {}) {
  if (!carouselTimer) startHeroCarousel(heroFallbacks);
  requestController?.abort();
  const controller = new AbortController();
  requestController = controller;
  if (!append) currentPage = 1;
  setLoading(true);

  const params = new URLSearchParams({
    q: getSearchQuery(),
    page: String(currentPage),
    page_size: '20',
    mature: 'false'
  });

  try {
    const response = await fetch(`https://api.openverse.org/v1/images/?${params}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });
    if (!response.ok) throw new Error(`Openverse respondeu ${response.status}`);

    const data = await response.json();
    if (requestController !== controller) return;
    const images = data.results || [];
    totalPages = data.page_count || 1;

    if (!append && activeCategory === 'all' && !queryInput.value.trim()) {
      startHeroCarousel(images.map(image => image.thumbnail || image.url));
    }

    if (!append) grid.replaceChildren();
    images.forEach(image => grid.append(makeCard(image)));

    emptyState.classList.toggle('show', grid.children.length === 0);
    emptyState.textContent = grid.children.length
      ? ''
      : 'Nenhuma imagem encontrada. Tente outro termo ou categoria.';
    if (grid.children.length) {
      const heading = document.querySelector('.gallery-title');
      const label = searchTerm || (activeCategory !== 'all' ? activeCategory : '');
      heading.lastChild.textContent = label ? `Resultados para “${label}”` : 'Imagens em Destaque';
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    if (requestController !== controller) return;
    console.error('Falha ao buscar imagens no Openverse:', error);
    if (!append) grid.replaceChildren();
    emptyState.textContent = 'Não foi possível carregar imagens agora. Confira sua conexão e tente novamente.';
    emptyState.classList.add('show');
    notify('Não foi possível conectar ao Openverse.');
  } finally {
    if (requestController === controller) setLoading(false);
  }
}

document.getElementById('searchForm').addEventListener('submit', event => {
  event.preventDefault();
  searchTerm = queryInput.value.trim();
  searchImages();
  document.getElementById('imagens').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

queryInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    document.getElementById('searchForm').requestSubmit();
  }
});

document.querySelectorAll('.chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelector('.chip.selected')?.classList.remove('selected');
    chip.classList.add('selected');
    activeCategory = chip.dataset.category;
    searchTerm = queryInput.value.trim();
    searchImages();
  });
});

const loadMoreObserver = new IntersectionObserver(entries => {
  const entry = entries[0];
  if (!entry.isIntersecting || isLoading || currentPage >= totalPages || grid.children.length === 0) return;
  currentPage += 1;
  searchImages({ append: true });
}, { rootMargin: '500px 0px' });

loadMoreObserver.observe(loadMoreSentinel);

const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const savedTheme = localStorage.getItem('imagehub-theme');

function applyTheme(dark) {
  document.body.classList.toggle('dark', dark);
  themeToggle.setAttribute('aria-label', dark ? 'Ativar tema claro' : 'Ativar tema escuro');
  themeToggle.title = dark ? 'Ativar tema claro' : 'Ativar tema escuro';
  themeIcon.innerHTML = dark
    ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    : '<path d="M20.2 15.5A8.8 8.8 0 0 1 8.5 3.8 9 9 0 1 0 20.2 15.5Z"/>';
}

applyTheme(savedTheme === 'dark');

themeToggle.addEventListener('click', () => {
  const dark = !document.body.classList.contains('dark');
  applyTheme(dark);
  localStorage.setItem('imagehub-theme', dark ? 'dark' : 'light');
});

document.getElementById('loginBtn').addEventListener('click', () => {
  notify('Em breve: entre para salvar suas imagens favoritas.');
});

searchImages();
