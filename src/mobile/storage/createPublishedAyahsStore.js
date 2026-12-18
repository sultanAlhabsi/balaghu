export const PUBLISHED_AYAHS_KEY = '@balaghu/published-ayah-numbers-v1';

const TOTAL_AYAHS = 6236;

export class PublishedAyahsStorageError extends Error {
  constructor(message = 'تعذر قراءة سجل الآيات المنشورة', options) {
    super(message, options);
    this.name = 'PublishedAyahsStorageError';
    this.code = 'PUBLISHED_AYAHS_STORAGE_FAILED';
  }
}

function isValidGlobalNumber(number) {
  return Number.isInteger(number) && number >= 1 && number <= TOTAL_AYAHS;
}

function normalizeStoredNumbers(value) {
  if (!Array.isArray(value)) {
    throw new PublishedAyahsStorageError();
  }

  return [...new Set(value.filter(isValidGlobalNumber))];
}

export function createPublishedAyahsStore(storage) {
  if (
    !storage
    || typeof storage.getItem !== 'function'
    || typeof storage.setItem !== 'function'
  ) {
    throw new TypeError('A compatible storage adapter is required');
  }

  let writeQueue = Promise.resolve();

  const load = async () => {
    try {
      const raw = await storage.getItem(PUBLISHED_AYAHS_KEY);
      if (raw === null) return [];
      return normalizeStoredNumbers(JSON.parse(raw));
    } catch (error) {
      if (error instanceof PublishedAyahsStorageError) {
        throw error;
      }
      throw new PublishedAyahsStorageError(undefined, { cause: error });
    }
  };

  const update = (updater) => {
    const operation = writeQueue.then(async () => {
      const current = await load();
      const next = updater(current);

      try {
        await storage.setItem(PUBLISHED_AYAHS_KEY, JSON.stringify(next));
      } catch (error) {
        throw new PublishedAyahsStorageError(
          'تعذر حفظ سجل الآيات المنشورة',
          { cause: error }
        );
      }

      return next;
    });

    writeQueue = operation.catch(() => undefined);
    return operation;
  };

  return {
    load,
    add(globalNumber) {
      if (!isValidGlobalNumber(globalNumber)) {
        return Promise.reject(new TypeError('Invalid global ayah number'));
      }

      return update((current) => (
        current.includes(globalNumber) ? current : [...current, globalNumber]
      ));
    },
    remove(globalNumber) {
      if (!isValidGlobalNumber(globalNumber)) {
        return Promise.reject(new TypeError('Invalid global ayah number'));
      }

      return update((current) => current.filter((number) => number !== globalNumber));
    },
  };
}
