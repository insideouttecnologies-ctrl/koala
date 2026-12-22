const categoryQueries = {
  all: 'beautiful photography aesthetic',
  natureza: 'nature landscape mountain',
  paisagens: 'beautiful landscape scenery panorama',
  cidades: 'city urban skyline street architecture',
  arquitetura: 'modern architecture building interior',
  viagens: 'travel destination adventure tourism',
  gastronomia: 'food cuisine restaurant gourmet',
  moda: 'fashion style clothing editorial',
  dizeres: 'typography quote text motivation lettering',
  anime: 'anime illustration',
  tecnologia: 'modern technology computer',
  animais: 'wild animals wildlife',
  carros: 'luxury sports car',
  papel: 'beautiful wallpaper landscape',
  outro: 'creative art photography'
};

const grid = document.getElementById('imageGrid');
const queryInput = document.getElementById('searchInput');
const emptyState = document.getElementById('emptyState');
const favoritesNotice = document.getElementById('favoritesNotice');
const viewMoreButton = document.getElementById('viewMore');
const loadMoreSentinel = document.getElementById('loadMoreSentinel');
let activeCategory = 'all';
let currentPage = 1;
let totalPages = 1;
let searchTerm = '';
let isLoading = false;
let requestController = null;
let favoritesViewActive = false;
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

const FAVORITES_KEY = 'koala-favorites';

function getFavorites() {
  try {
    const favorites = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
    return Array.isArray(favorites) ? favorites : [];
  } catch {
    return [];
  }
}

function saveFavorites(favorites) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch (error) {
    console.error('Não foi possível salvar as favoritas no armazenamento local:', error);
    notify('Não foi possível salvar a alteração nos favoritos neste navegador.');
  }
}

function getFavoriteId(image) {
  if (typeof image === 'string') return image;
  return image.id || image.links?.html || image.urls?.regular || '';
}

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

  const pageUrl = image.links?.html || 'https://unsplash.com';
  const imageUrl = image.urls?.regular || image.urls?.full;

  const imageLink = document.createElement('a');
  imageLink.className = 'image-source';
  imageLink.href = pageUrl;
  imageLink.target = '_blank';
  imageLink.rel = 'noopener noreferrer';
  imageLink.title = 'Abrir imagem no Unsplash';

  const img = document.createElement('img');
  img.src = image.urls?.small || imageUrl;
  img.alt = image.alt_description || image.description || 'Imagem do Unsplash';
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  imageLink.append(img);

  const imageFrame = document.createElement('div');
  imageFrame.className = 'card-image';
  imageFrame.append(imageLink);

  const resolution = document.createElement('span');
  resolution.className = 'resolution';
  resolution.textContent = image.width && image.height
    ? `${image.width}×${image.height}`
    : 'Unsplash';

  const credit = document.createElement('a');
  credit.className = 'image-credit';
  credit.href = image.user?.links?.html || pageUrl;
  credit.target = '_blank';
  credit.rel = 'noopener noreferrer';
  credit.textContent = image.user?.name
    ? `© ${image.user.name} · Unsplash`
    : 'Unsplash';
  credit.setAttribute('aria-label', 'Ver fotógrafo no Unsplash');

  const actions = document.createElement('div');
  actions.className = 'card-actions';

  const cardFooter = document.createElement('div');
  cardFooter.className = 'card-footer';

  const download = document.createElement('a');
  download.className = 'download';
  download.href = `/api/download?url=${encodeURIComponent(imageUrl)}`;
  download.setAttribute('download', 'koala-image');
  download.setAttribute('aria-label', `Baixar imagem: ${img.alt}`);
  download.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v11m0 0 4-4m-4 4-4-4M5 16v4h14v-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>Baixar';
  download.addEventListener('click', () => {
    notify('Download iniciado. Confira os direitos de uso da imagem.');
  });

  const favorite = document.createElement('button');
  favorite.type = 'button';
  favorite.className = 'favorite';
  favorite.classList.toggle('selected', isImageFavorited(image));
  favorite.setAttribute('aria-label', isImageFavorited(image) ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
  favorite.setAttribute('aria-pressed', String(isImageFavorited(image)));
  favorite.title = isImageFavorited(image) ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
  favorite.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s-7-4.35-9.33-8.36C.9 9.35 2.35 5 6.7 5c2.08 0 3.55 1.05 4.3 2.08C11.75 6.05 13.22 5 15.3 5c4.35 0 5.8 4.35 4.03 7.64C17 16.65 12 21 12 21Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>';

  favorite.addEventListener('click', () => {
    const favorited = !isImageFavorited(image);
    updateFavorites(image, favorited);
    favorite.classList.toggle('selected', favorited);
    favorite.setAttribute('aria-pressed', String(favorited));
    favorite.setAttribute('aria-label', favorited ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
    favorite.title = favorited ? 'Remover dos favoritos' : 'Adicionar aos favoritos';
    notify(favorited ? 'Imagem adicionada às favoritas.' : 'Imagem removida das favoritas.');

    if (favoritesViewActive && !favorited) {
      card.remove();
      emptyState.classList.toggle('show', grid.children.length === 0);
      emptyState.textContent = grid.children.length ? '' : 'Você ainda não adicionou imagens aos favoritos.';
    }
  });

  const share = document.createElement('button');
  share.type = 'button';
  share.className = 'share-image';
  share.setAttribute('aria-label', 'Compartilhar imagem ou usar em um app');
  share.title = 'Compartilhar imagem ou usar como foto de perfil em um app';
  share.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="18" cy="5" r="3" stroke="currentColor" stroke-width="2"/><circle cx="6" cy="12" r="3" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="19" r="3" stroke="currentColor" stroke-width="2"/><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.4" stroke="currentColor" stroke-width="2"/></svg>';
  share.addEventListener('click', () => shareImage(image));

  actions.append(favorite, share, download);
  cardFooter.append(credit, actions);
  imageFrame.append(resolution);
  card.append(imageFrame, cardFooter);
  return card;
}

function updateFavorites(image, favorited) {
  const id = getFavoriteId(image);
  let favorites = getFavorites().filter(favorite => getFavoriteId(favorite) !== id);
  if (favorited) {
    favorites.push({
      id,
      urls: {
        small: image.urls?.small,
        regular: image.urls?.regular,
        full: image.urls?.full
      },
      links: { html: image.links?.html },
      user: {
        name: image.user?.name,
        links: { html: image.user?.links?.html }
      },
      alt_description: image.alt_description,
      description: image.description,
      width: image.width,
      height: image.height
    });
  }
  saveFavorites(favorites);
}

function isImageFavorited(image) {
  const favorites = getFavorites();
  return favorites.some(favorite => getFavoriteId(favorite) === getFavoriteId(image));
}

async function shareImage(image) {
  const imageUrl = image.urls?.regular || image.urls?.full;
  const pageUrl = image.links?.html || imageUrl;
  const title = image.alt_description || image.description || 'Imagem do Koala';
  if (!imageUrl) {
    notify('Não foi possível encontrar o endereço desta imagem.');
    return;
  }

  try {
    const response = await fetch(`/api/download?url=${encodeURIComponent(imageUrl)}`);
    if (!response.ok) throw new Error(`Download respondeu ${response.status}`);
    const blob = await response.blob();
    const file = new File([blob], `koala-${image.id || 'imagem'}.${getImageExtension(imageUrl, blob.type)}`, {
      type: blob.type || 'image/jpeg'
    });

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, text: `Imagem encontrada no Koala: ${pageUrl}` });
      notify('Imagem compartilhada. Se o app permitir, você pode escolhê-la como foto de perfil.');
      return;
    }

    if (navigator.share) {
      await navigator.share({ title, text: `Imagem encontrada no Koala: ${pageUrl}`, url: pageUrl });
      notify('Link compartilhado. Para usar a foto de perfil, baixe a imagem e escolha-a no app.');
      return;
    }

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
    notify('Imagem baixada. Agora você pode escolhê-la no app da rede social.');
  } catch (error) {
    if (error.name === 'AbortError') return;
    console.warn('Não foi possível compartilhar o arquivo da imagem:', error);
    const link = document.createElement('a');
    link.href = `/api/download?url=${encodeURIComponent(imageUrl)}`;
    link.download = `koala-${image.id || 'imagem'}.jpg`;
    link.click();
    notify('O compartilhamento não está disponível. A imagem será baixada para você usar no app.');
  }
}

async function downloadImage(image) {
  const imageUrl = image.url;

  try {
    const response = await fetch(imageUrl, { mode: 'cors' });
    if (!response.ok) throw new Error(`Download respondeu ${response.status}`);

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `wikimedia-${Date.now()}.${getImageExtension(imageUrl, blob.type)}`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
    notify('Download iniciado. Confira a licença da imagem antes de reutilizar.');
  } catch (error) {
    console.warn('Download direto indisponível para esta imagem:', error);
    window.open(imageUrl, '_blank', 'noopener,noreferrer');
    notify('O servidor bloqueou o download direto. A imagem foi aberta em outra aba.');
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
    layer.style.setProperty('--slide-image', `url(${JSON.stringify(imageUrl)})`);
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
  if (favoritesViewActive && append) return;
  if (!append) favoritesNotice.hidden = true;
  if (!carouselTimer) startHeroCarousel(heroFallbacks);
  requestController?.abort();
  const controller = new AbortController();
  requestController = controller;
  if (!append) currentPage = 1;
  setLoading(true);

  const params = new URLSearchParams({
    q: getSearchQuery(),
    page: String(currentPage),
    per_page: '30'
  });

  try {
    const response = await fetch(`/api/photos?${params}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('A API de imagens não está disponível nesta hospedagem. O GitHub Pages publica apenas os arquivos estáticos; publique também o servidor Python em um serviço com backend.');
    }

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Unsplash respondeu ${response.status}`);
    if (requestController !== controller) return;

    const images = data.results || [];
    totalPages = data.total_pages || 1;

    if (!append && activeCategory === 'all' && !queryInput.value.trim()) {
      startHeroCarousel(images.map(image => image.urls?.regular));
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
    console.error('Falha ao buscar imagens no Unsplash:', error);
    if (!append) grid.replaceChildren();
    emptyState.textContent = error.message;
    emptyState.classList.add('show');
    notify('Não foi possível conectar ao Unsplash.');
  } finally {
    if (requestController === controller) setLoading(false);
  }
}

function showFavorites() {
  favoritesViewActive = true;
  favoritesNotice.hidden = false;
  requestController?.abort();
  setLoading(false);

  const favorites = getFavorites();
  grid.replaceChildren();
  favorites.forEach(image => grid.append(makeCard(image)));

  emptyState.classList.toggle('show', favorites.length === 0);
  emptyState.textContent = favorites.length
    ? ''
    : 'Você ainda não adicionou imagens aos favoritos.';

  const heading = document.querySelector('.gallery-title');
  heading.lastChild.textContent = 'Minhas Favoritas';
  document.getElementById('imagens').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

document.getElementById('favoritesBtn').addEventListener('click', showFavorites);
document.getElementById('mobileFavoritesBtn').addEventListener('click', showFavorites);

document.getElementById('searchForm').addEventListener('submit', event => {
  event.preventDefault();
  favoritesViewActive = false;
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
    favoritesViewActive = false;
  });
});

const loadMoreObserver = new IntersectionObserver(entries => {
  const entry = entries[0];
  if (favoritesViewActive || !entry.isIntersecting || isLoading || currentPage >= totalPages || grid.children.length === 0) return;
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
  window.location.href = 'login.html';
});

const sobreBtn = document.getElementById('sobreBtn');
const aboutModal = document.getElementById('aboutModal');
const aboutClose = document.getElementById('aboutClose');

sobreBtn?.addEventListener('click', event => {
  event.preventDefault();
  aboutModal.showModal();
});

aboutClose?.addEventListener('click', () => aboutModal.close());

aboutModal?.addEventListener('click', event => {
  if (event.target === aboutModal) aboutModal.close();
});

const mobileAboutBtn = document.getElementById('mobileAboutBtn');

mobileAboutBtn?.addEventListener('click', () => {
  aboutModal?.showModal();
});

searchImages();
