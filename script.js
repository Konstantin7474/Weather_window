(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'weather-window-last-weather';
  const REFRESH_MS = 15 * 60 * 1000;
  const DEFAULT_PLACE = { name: 'Екатеринбург', country: 'Россия', latitude: 56.8389, longitude: 60.6057, timezone: 'Asia/Yekaterinburg' };
  const weatherCodes = {
    0: ['Ясно', '☀', 'Солнечный день — можно выйти налегке'],
    1: ['Преимущественно ясно', '🌤', 'Светлый день, идеальный для прогулки'],
    2: ['Переменная облачность', '⛅', 'Облака неспешно проплывают за окном'],
    3: ['Облачно', '☁', 'Небо затянуто облаками, но день всё ещё хорош'],
    45: ['Туман', '〰', 'Мир за окном сегодня немного загадочный'],
    48: ['Изморозь', '❄', 'Иней украсил всё вокруг'],
    51: ['Лёгкая морось', '🌦', 'Небольшая морось — самое время для капюшона'],
    53: ['Морось', '🌦', 'За окном накрапывает дождь'],
    55: ['Сильная морось', '🌧', 'Мелкий дождь становится настойчивее'],
    56: ['Ледяная морось', '🌧', 'Скользко и сыро — выбирайте тёплую обувь'],
    57: ['Ледяная морось', '🌧', 'Скользко и сыро — выбирайте тёплую обувь'],
    61: ['Небольшой дождь', '🌦', 'Лёгкий дождь — зонт не помешает'],
    63: ['Дождь', '🌧', 'За окном дождь, а дома уютно'],
    65: ['Сильный дождь', '🌧', 'Ливень за окном — лучше остаться в тепле'],
    66: ['Ледяной дождь', '🌧', 'Холодный дождь, одевайтесь теплее'],
    67: ['Сильный ледяной дождь', '🌧', 'Сильный холодный дождь — берегите себя'],
    71: ['Лёгкий снег', '❄', 'Первые снежинки кружатся за окном'],
    73: ['Снег', '❄', 'Снежный день создан для тёплого шарфа'],
    75: ['Сильный снег', '❄', 'Снег укрыл всё вокруг мягким покрывалом'],
    77: ['Снежная крупа', '❄', 'За окном кружит снежная крупа'],
    80: ['Кратковременный дождь', '🌦', 'Дождевые облака ненадолго заглянули в гости'],
    81: ['Ливень', '🌧', 'Сильный дождь — самое время для чашки чая'],
    82: ['Сильный ливень', '🌧', 'За окном настоящий ливень'],
    85: ['Снегопад', '❄', 'Снежинки кружатся в воздухе'],
    86: ['Сильный снегопад', '❄', 'За окном густой снегопад'],
    95: ['Гроза', '⛈', 'Гроза гремит вдали — лучше переждать дома'],
    96: ['Гроза с градом', '⛈', 'Гроза с градом — оставайтесь в укрытии'],
    99: ['Сильная гроза', '⛈', 'За окном бушует гроза']
  };
  const demoData = {
    clear: { temperature: 21, feels: 21, wind: 8, humidity: 48, code: 1, cloud: 8, place: 'Екатеринбург' },
    cloudy: { temperature: 5, feels: 0, wind: 21, humidity: 86, code: 3, cloud: 88, place: 'Екатеринбург' },
    rain: { temperature: 12, feels: 9, wind: 22, humidity: 91, code: 63, cloud: 100, place: 'Екатеринбург' },
    storm: { temperature: 18, feels: 16, wind: 38, humidity: 94, code: 95, cloud: 100, place: 'Екатеринбург' },
    snow: { temperature: -4, feels: -8, wind: 16, humidity: 86, code: 73, cloud: 92, place: 'Екатеринбург' },
    wind: { temperature: 16, feels: 12, wind: 42, humidity: 52, code: 2, cloud: 30, place: 'Екатеринбург' },
    hot: { temperature: 35, feels: 38, wind: 6, humidity: 28, code: 0, cloud: 4, place: 'Екатеринбург' },
    cold: { temperature: -12, feels: -17, wind: 19, humidity: 72, code: 71, cloud: 70, place: 'Екатеринбург' }
  };
  let place = DEFAULT_PLACE;
  let currentData = null;
  let demoMode = false;
  let toastTimer;
  let suggestionTimer;
  let suggestionController;
  let citySuggestions = [];
  let activeSuggestionIndex = -1;
  let weatherRequest = 0;

  function localTimeAndDate(timezone) {
    const now = new Date();
    const time = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: timezone && timezone !== 'auto' ? timezone : undefined }).format(now);
    const date = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: timezone && timezone !== 'auto' ? timezone : undefined }).format(now);
    return { time, date: date.charAt(0).toUpperCase() + date.slice(1) };
  }

  function stateFor(data) {
    const code = Number(data.code);
    const temp = Number(data.temperature);
    const wind = Number(data.wind);
    let state = 'clear';
    if ([95, 96, 99].includes(code)) state = 'storm';
    else if ([65, 67, 82].includes(code)) state = 'rain';
    else if ([71, 73, 75, 77, 85, 86].includes(code)) state = 'snow';
    else if ([51, 53, 55, 56, 57, 61, 63, 66, 80, 81].includes(code)) state = 'rain';
    else if (code >= 45 && code <= 48 || code === 3 || Number(data.cloud) >= 65) state = 'cloudy';
    else if (wind >= 35) state = 'wind';
    else if (temp > 32) state = 'hot';
    return state;
  }


  const shortNotes = {
    cloudy: 'Мягкий свет и тихое небо за окном',
    clear: 'Погода для неспешной прогулки',
    rain: 'Захватите зонт, если идёте гулять',
    storm: 'За окном гроза — время для чашки чая',
    snow: 'Снежинки кружатся в прохладном воздухе',
    wind: 'Сегодня ветрено — пригодится капюшон',
    hot: 'Солнечный день — возьмите воду на прогулку',
    cold: 'Мороз рисует узоры на окнах'
  };
  function updateScene(state) {
    const landscape = $('landscape');
    if (landscape.dataset.weather === state) return;
    landscape.dataset.weather = state;
    const particles = landscape.querySelector('.particles');
    particles.replaceChildren();
    const snowy = state === 'snow' || state === 'cold';
    if (!snowy && state !== 'rain' && state !== 'storm') return;
    particles.className = snowy ? 'particles snow' : 'particles';
    for (let i = 0; i < (snowy ? 42 : 62); i++) {
      const flake = document.createElement('i');
      flake.style.setProperty('--x', Math.random() * 108 + '%');
      flake.style.setProperty('--size', (2 + Math.random() * 3) + 'px');
      flake.style.setProperty('--speed', (snowy ? 5 + Math.random() * 5 : .8 + Math.random() * .6) + 's');
      flake.style.setProperty('--delay', (-Math.random() * 10) + 's');
      particles.appendChild(flake);
    }
  }

  function render(data, { save = false, source = 'api' } = {}) {
    currentData = data;
    const state = data.scenario || stateFor(data);
    updateScene(state);
    $('cityName').textContent = place.name;
    $('temperature').textContent = Math.round(data.temperature);
    $('feelsLike').textContent = Math.round(data.feels) + '°';
    $('windSpeed').innerHTML = Math.round(data.wind) + ' <small>км/ч</small>';
    $('humidity').innerHTML = Math.round(data.humidity) + '<small>%</small>';
    $('conditionLabel').textContent = source === 'demo'
      ? document.querySelector('[data-scenario="' + state + '"] b').textContent
      : (weatherCodes[data.code]?.[0] || 'Переменная погода');
    $('weatherIcon').innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#i-' + state + '"></use></svg>';
    $('weatherNote').textContent = data.isDay === false && ['clear', 'cloudy'].includes(state)
      ? 'Вечер за окном — самое время замедлиться' : shortNotes[state];
    const labels = {demo:'Демо-режим', cache:'Последние данные', sample:'Пример погоды', api:'Погода обновлена'};
    $('connectionLabel').textContent = labels[source];
    document.querySelector('.live-indicator').classList.toggle('offline', source === 'cache' || source === 'sample');
    const local = localTimeAndDate(place.timezone);
    $('todayLabel').textContent = local.date;
    $('sceneTime').textContent = local.time;
    document.querySelectorAll('.scenario').forEach(button => {
      const active = button.dataset.scenario === state;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active && source === 'demo'));
    });
    if (save) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ data, place, savedAt: Date.now() })); } catch (_) {}
    }
  }
  function setDemo(enabled) {
    demoMode = enabled;
    $('demoToggle').checked = enabled;
    $('scenarioList').classList.toggle('disabled', !enabled);
    if (enabled) selectScenario(document.querySelector('.scenario.active')?.dataset.scenario || 'clear');
    else loadWeather();
  }

  function selectScenario(name) {
    if (!demoData[name]) return;
    weatherRequest++;
    demoMode = true;
    $('demoToggle').checked = true;
    $('scenarioList').classList.remove('disabled');
    render({ ...demoData[name], scenario: name, isDay: true }, { source: 'demo' });
  }

  async function loadWeather() {
    if (demoMode) return;
    const requestId = ++weatherRequest;
    setConnection('loading');
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({ latitude: place.latitude, longitude: place.longitude, current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,wind_speed_10m', timezone: 'auto', wind_speed_unit: 'kmh' }).toString();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error(`Weather API returned ${response.status}`);
      const json = await response.json();
      if (!json.current) throw new Error('Weather data is missing');
      if (requestId !== weatherRequest || demoMode) return;
      place.timezone = json.timezone || place.timezone;
      const c = json.current;
      const data = { temperature: c.temperature_2m, feels: c.apparent_temperature, wind: c.wind_speed_10m, humidity: c.relative_humidity_2m, code: c.weather_code, cloud: c.cloud_cover, isDay: Boolean(c.is_day), precipitation: c.precipitation };
      render(data, { save: true, source: 'api' });
      setConnection('online');
    } catch (error) {
      if (requestId !== weatherRequest || demoMode) return;
      setConnection('offline');
      const saved = readCache();
      if (saved?.data && saved.place.latitude === place.latitude && saved.place.longitude === place.longitude) {
        place = { ...DEFAULT_PLACE, ...saved.place };
        render(saved.data, { source: 'cache' });
        showToast('Нет соединения. Показываем последние данные о погоде.');
      } else {
        render({ ...demoData.cloudy, scenario: 'cloudy', isDay: true }, { source: 'sample' });
        $('connectionLabel').textContent = 'Нет соединения · пример';
      }
    }
  }

  function readCache() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (_) { return null; }
  }

  function setConnection(status) {
    const indicator = document.querySelector('.live-indicator');
    indicator.classList.toggle('offline', status === 'offline');
    if (status === 'loading') $('connectionLabel').textContent = 'Обновляем погоду';
    if (status === 'online') $('connectionLabel').textContent = 'Погода обновлена';
    if (status === 'offline') $('connectionLabel').textContent = 'Нет соединения';
  }

  function closeSuggestions() {
    clearTimeout(suggestionTimer);
    suggestionController?.abort();
    suggestionController = null;
    citySuggestions = [];
    $('citySuggestions').hidden = true;
    $('cityInput').setAttribute('aria-expanded', 'false');
    $('cityInput').removeAttribute('aria-activedescendant');
    activeSuggestionIndex = -1;
  }

  function showSuggestionStatus(message) {
    const list = $('citySuggestions');
    list.replaceChildren();
    const status = document.createElement('div');
    status.className = 'city-search-status';
    status.setAttribute('role', 'status');
    status.textContent = message;
    list.append(status);
    list.hidden = false;
    $('cityInput').setAttribute('aria-expanded', 'true');
  }

  function renderSuggestions(results) {
    citySuggestions = results;
    activeSuggestionIndex = -1;
    const list = $('citySuggestions');
    list.replaceChildren();
    if (!results.length) {
      showSuggestionStatus('Город не найден');
      return;
    }
    results.forEach((city, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'city-option';
      option.id = `city-option-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      const name = document.createElement('span');
      name.textContent = city.name;
      const details = document.createElement('small');
      details.textContent = [city.admin1, city.country].filter(Boolean).join(', ');
      option.append(name, details);
      option.addEventListener('pointerdown', (event) => event.preventDefault());
      option.addEventListener('click', () => chooseCity(city));
      list.append(option);
    });
    list.hidden = false;
    $('cityInput').setAttribute('aria-expanded', 'true');
  }

  function setActiveSuggestion(index) {
    if (!citySuggestions.length) return;
    activeSuggestionIndex = (index + citySuggestions.length) % citySuggestions.length;
    const options = $('citySuggestions').querySelectorAll('[role="option"]');
    options.forEach((option, optionIndex) => option.setAttribute('aria-selected', String(optionIndex === activeSuggestionIndex)));
    $('cityInput').setAttribute('aria-activedescendant', `city-option-${activeSuggestionIndex}`);
    options[activeSuggestionIndex]?.scrollIntoView({ block: 'nearest' });
  }

  function scheduleCitySuggestions(query) {
    clearTimeout(suggestionTimer);
    if (suggestionController) suggestionController.abort();
    if (query.length < 2) {
      closeSuggestions();
      citySuggestions = [];
      return;
    }
    showSuggestionStatus('Ищем города…');
    suggestionTimer = setTimeout(() => fetchCitySuggestions(query), 260);
  }

  async function fetchCitySuggestions(query) {
    suggestionController = new AbortController();
    const endpoint = new URL('https://geocoding-api.open-meteo.com/v1/search');
    endpoint.search = new URLSearchParams({ name: query, count: '7', language: 'ru', format: 'json' }).toString();
    try {
      const response = await fetch(endpoint, { signal: suggestionController.signal });
      if (!response.ok) throw new Error('City suggestions request failed');
      const json = await response.json();
      if ($('cityInput').value.trim() !== query) return;
      renderSuggestions(json.results || []);
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.warn('City suggestions failed:', error);
      if ($('cityInput').value.trim() === query) showSuggestionStatus('Не удалось загрузить список городов');
    }
  }

  function chooseCity(result) {
    place = { name: result.name, admin1: result.admin1, country: result.country, latitude: result.latitude, longitude: result.longitude, timezone: result.timezone || 'auto' };
    closeSuggestions();
    $('citySearch').hidden = true;
    $('cityInput').value = '';
    demoMode = false;
    $('demoToggle').checked = false;
    $('cityName').textContent = place.name;
    $('searchToggle').focus();
    loadWeather();
  }

  async function searchCity(query) {
    const endpoint = new URL('https://geocoding-api.open-meteo.com/v1/search');
    endpoint.search = new URLSearchParams({ name: query, count: '1', language: 'ru', format: 'json' }).toString();
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error('Geocoding request failed');
      const json = await response.json();
      if (!json.results?.length) { showToast('Не нашли такой город. Попробуйте другое название.'); return; }
      chooseCity(json.results[0]);
    } catch (error) {
      console.warn('City search failed:', error);
      showToast('Не получилось найти город. Проверьте подключение.');
    }
  }


  function locateUser() {
    if (!navigator.geolocation) { showToast('Геолокация недоступна в этом браузере.'); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      chooseCity({ name: 'Моё местоположение', latitude: coords.latitude, longitude: coords.longitude });
    }, error => {
      showToast(error.code === 1 ? 'Для геолокации нужен доступ к местоположению.' : 'Не удалось определить местоположение.');
    }, { timeout: 12000, maximumAge: 600000 });
  }
  function showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3600);
  }

  function init() {
    $('searchToggle').addEventListener('click', () => {
      $('citySearch').hidden = !$('citySearch').hidden;
      if (!$('citySearch').hidden) $('cityInput').focus();
      else closeSuggestions();
    });
    $('citySearch').addEventListener('submit', (event) => { event.preventDefault(); const query = $('cityInput').value.trim(); if (query) searchCity(query); });
    $('cityInput').addEventListener('input', (event) => scheduleCitySuggestions(event.target.value.trim()));
    $('cityInput').addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' && !$('citySuggestions').hidden) { event.preventDefault(); setActiveSuggestion(activeSuggestionIndex + 1); }
      else if (event.key === 'ArrowUp' && !$('citySuggestions').hidden) { event.preventDefault(); setActiveSuggestion(activeSuggestionIndex < 0 ? citySuggestions.length - 1 : activeSuggestionIndex - 1); }
      else if (event.key === 'Enter' && !$('citySuggestions').hidden && activeSuggestionIndex >= 0) { event.preventDefault(); chooseCity(citySuggestions[activeSuggestionIndex]); }
      else if (event.key === 'Escape') { closeSuggestions(); $('citySearch').hidden = true; $('searchToggle').focus(); }
    });
    $('cityInput').addEventListener('blur', () => setTimeout(() => { if (!document.activeElement?.closest?.('#citySuggestions')) closeSuggestions(); }, 120));
    document.addEventListener('pointerdown', (event) => { if (!$('locationBox').contains(event.target)) { closeSuggestions(); $('citySearch').hidden = true; } });
    $('locationButton').addEventListener('click', locateUser);
    $('demoToggle').addEventListener('change', (event) => setDemo(event.target.checked));
    document.querySelectorAll('.scenario').forEach((button) => button.addEventListener('click', () => selectScenario(button.dataset.scenario)));
    $('themeToggle').addEventListener('click', () => {
      document.body.classList.toggle('dark');
      try { localStorage.setItem('weather-window-theme', document.body.classList.contains('dark') ? 'dark' : 'light'); } catch (_) { /* Ignore storage restrictions. */ }
    });
    try { if (localStorage.getItem('weather-window-theme') === 'dark') document.body.classList.add('dark'); } catch (_) { /* Ignore storage restrictions. */ }
    const saved = readCache();
    if (saved?.data) {
      place = { ...DEFAULT_PLACE, ...saved.place };
      render(saved.data, { source: 'cache' });
    } else {
      render({ ...demoData.cloudy, scenario: 'cloudy', isDay: true }, { source: 'sample' });
      $('connectionLabel').textContent = 'Подключаемся к погоде';
    }
    loadWeather();
    setInterval(() => { if (!demoMode) loadWeather(); }, REFRESH_MS);
    setInterval(() => {
      if (currentData) {
        $('sceneTime').textContent = localTimeAndDate(place.timezone || 'auto').time;
        $('todayLabel').textContent = localTimeAndDate(place.timezone || 'auto').date;
      }
    }, 30000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
