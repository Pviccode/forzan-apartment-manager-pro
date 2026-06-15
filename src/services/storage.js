export const KEYS = {
  BOOKINGS: 'forzan-bookings',
  CLOSURES: 'forzan-closures',
  SETTINGS: 'forzan-settings',
};

export const saveData = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (err) {
    if (err.name === 'QuotaExceededError') {
      console.warn('Storage quota exceeded');
    } else {
      console.error(`Failed to save ${key}:`, err);
    }
    return false;
  }
};

export const loadData = (key) => {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : null;
  } catch (err) {
    console.error(`Failed to load [${key}]:`, err);
    return null;
  }
};

export const removeData = (key) => {
  try {
    localStorage.removeItem(key);
  } catch (err) {
    console.error(`Failed to remove [${key}]:`, err);
  }
};

export const clearAllAppData = () => {
  Object.values(KEYS).forEach(key => removeData(key));
};