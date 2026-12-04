import Dexie from 'dexie';
export const db = new Dexie('hengSengPOS');
db.version(1).stores({products:'id,code,name,category,active,updatedAt',sales:'id,createdAt,synced',outbox:'++id,kind,recordId,createdAt'});
