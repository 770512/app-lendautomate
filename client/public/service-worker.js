/**
 * Service Worker for Offline Mode Support
 * 
 * Features:
 * - Caches API responses for offline access
 * - Syncs data when connection is restored
 * - Manages cache versioning
 * - Handles background sync
 */

const CACHE_NAME = 'mortgage-automator-v1';
const RUNTIME_CACHE = 'mortgage-automator-runtime';
const API_CACHE = 'mortgage-automator-api';
const IMAGE_CACHE = 'mortgage-automator-images';

// URLs to cache on install
const URLS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
];

// Install event - cache essential files
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker] Caching core files');
      return cache.addAll(URLS_TO_CACHE);
    })
  );
  
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && 
              cacheName !== RUNTIME_CACHE && 
              cacheName !== API_CACHE && 
              cacheName !== IMAGE_CACHE) {
            console.log('[Service Worker] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  
  self.clients.claim();
});

// Fetch event - implement caching strategy
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests
  if (url.origin !== location.origin) {
    return;
  }

  // API requests - Network first, fallback to cache
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache successful API responses
          if (response.ok) {
            const responseClone = response.clone();
            caches.open(API_CACHE).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          // Return cached response if offline
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
              console.log('[Service Worker] Serving from cache:', request.url);
              return cachedResponse;
            }
            // Return offline page if no cache
            return caches.match('/offline.html').catch(() => {
              return new Response('Offline - No cached data available', {
                status: 503,
                statusText: 'Service Unavailable',
              });
            });
          });
        })
    );
    return;
  }

  // Image requests - Cache first, fallback to network
  if (request.destination === 'image') {
    event.respondWith(
      caches.open(IMAGE_CACHE).then((cache) => {
        return cache.match(request).then((response) => {
          return response || fetch(request).then((networkResponse) => {
            cache.put(request, networkResponse.clone());
            return networkResponse;
          });
        });
      })
    );
    return;
  }

  // HTML, CSS, JS - Network first, fallback to cache
  if (request.method === 'GET') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // Cache successful responses
          if (response.ok) {
            const responseClone = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          // Return cached response if offline
          return caches.match(request);
        })
    );
    return;
  }
});

// Background sync for offline data
self.addEventListener('sync', (event) => {
  console.log('[Service Worker] Background sync event:', event.tag);
  
  if (event.tag === 'sync-modifications') {
    event.waitUntil(syncModifications());
  }
  
  if (event.tag === 'sync-signatures') {
    event.waitUntil(syncSignatures());
  }
});

// Sync modifications when online
async function syncModifications() {
  try {
    const db = await openIndexedDB();
    const pendingModifications = await getPendingModifications(db);
    
    for (const modification of pendingModifications) {
      try {
        const response = await fetch('/api/trpc/loanModifications.submitModification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(modification.data),
        });
        
        if (response.ok) {
          await markModificationSynced(db, modification.id);
          console.log('[Service Worker] Synced modification:', modification.id);
        }
      } catch (error) {
        console.error('[Service Worker] Failed to sync modification:', error);
      }
    }
  } catch (error) {
    console.error('[Service Worker] Sync modifications error:', error);
    throw error; // Retry sync
  }
}

// Sync signatures when online
async function syncSignatures() {
  try {
    const db = await openIndexedDB();
    const pendingSignatures = await getPendingSignatures(db);
    
    for (const signature of pendingSignatures) {
      try {
        const response = await fetch('/api/trpc/documents.submitSignature', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(signature.data),
        });
        
        if (response.ok) {
          await markSignatureSynced(db, signature.id);
          console.log('[Service Worker] Synced signature:', signature.id);
        }
      } catch (error) {
        console.error('[Service Worker] Failed to sync signature:', error);
      }
    }
  } catch (error) {
    console.error('[Service Worker] Sync signatures error:', error);
    throw error; // Retry sync
  }
}

// IndexedDB helpers
function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('MortgageAutomator', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      if (!db.objectStoreNames.contains('pendingModifications')) {
        db.createObjectStore('pendingModifications', { keyPath: 'id' });
      }
      
      if (!db.objectStoreNames.contains('pendingSignatures')) {
        db.createObjectStore('pendingSignatures', { keyPath: 'id' });
      }
      
      if (!db.objectStoreNames.contains('cachedComparisons')) {
        db.createObjectStore('cachedComparisons', { keyPath: 'id' });
      }
    };
  });
}

function getPendingModifications(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('pendingModifications', 'readonly');
    const store = transaction.objectStore('pendingModifications');
    const request = store.getAll();
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function getPendingSignatures(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('pendingSignatures', 'readonly');
    const store = transaction.objectStore('pendingSignatures');
    const request = store.getAll();
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function markModificationSynced(db, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('pendingModifications', 'readwrite');
    const store = transaction.objectStore('pendingModifications');
    const request = store.delete(id);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

function markSignatureSynced(db, id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('pendingSignatures', 'readwrite');
    const store = transaction.objectStore('pendingSignatures');
    const request = store.delete(id);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

// Message handler for cache control
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    caches.keys().then((cacheNames) => {
      cacheNames.forEach((cacheName) => {
        caches.delete(cacheName);
      });
    });
  }
});
