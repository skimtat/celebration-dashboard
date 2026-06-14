import { useState, useEffect } from 'react';

const CONFIG_DEFAULTS = {
  personName: 'Celebration',
  personSubtitle: '',
  personEmoji: '🎉',
  photoIntervalSeconds: 15,
};

let _configCache = null;
let _configPending = null;

function loadConfig() {
  if (_configCache) return Promise.resolve(_configCache);
  if (!_configPending) {
    _configPending = fetch('/api/config')
      .then(r => r.json())
      .then(data => { _configCache = data; return data; })
      .catch(() => { _configCache = CONFIG_DEFAULTS; return CONFIG_DEFAULTS; });
  }
  return _configPending;
}

export function useConfig() {
  const [cfg, setCfg] = useState(_configCache || CONFIG_DEFAULTS);
  useEffect(() => { loadConfig().then(setCfg); }, []);
  return cfg;
}

export function useFacts() {
  const [facts, setFacts] = useState([]);
  useEffect(() => {
    fetch('/api/celebration/facts')
      .then(r => r.json())
      .then(setFacts)
      .catch(() => {});
  }, []);
  return facts;
}

export function usePhotos() {
  const [photos, setPhotos] = useState([]);
  useEffect(() => {
    fetch('/api/celebration/photos')
      .then(r => r.json())
      .then(setPhotos)
      .catch(() => {});
  }, []);
  return photos;
}
