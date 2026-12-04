import sqlite3 from 'sqlite3'

export class DatabaseService {
  constructor() {
    // Open database file
    this.db = new sqlite3.Database('./db/database.sqlite', {
      'open': true
    });

    // Create tables
    this.db.exec('CREATE TABLE IF NOT EXISTS media (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, splash_art_url TEXT);');
    this.db.exec('CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, media_id INTEGER NOT NULL, FOREIGN KEY(media_id) REFERENCES media(id) ON DELETE CASCADE)');
    this.db.exec('CREATE TABLE IF NOT EXISTS options (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, icon_url TEXT, category_id INTEGER NOT NULL, FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE CASCADE)');
    this.db.exec('CREATE TABLE IF NOT EXISTS user_roles (identifier TEXT NOT NULL, role TEXT NOT NULL, PRIMARY KEY(identifier,role))');
    this.db.run('PRAGMA foreign_keys = ON');
  }

  add_user_role(identifier, role) {
    const insert = this.db.prepare('INSERT INTO user_roles (identifier, role) VALUES (?, ?)');
    insert.run(identifier, role);
    insert.finalize();
  }

  remove_user_role(identifier, role) {
    const del = this.db.prepare('DELETE FROM user_roles WHERE identifier=? AND role=?');
    del.run(identifier, role);
    del.finalize();
  }

  get_user_roles(identifier) {
    return new Promise((resolve) => {
      const sql = 'SELECT role FROM user_roles WHERE identifier = ?';

      this.db.all(sql, [identifier], (err, rows) => {
        if (err) {
          console.error(err);
          return [];
        }

        resolve(rows.map(row => row.role));
      });
    });
  }

  get_db_counts() {
    return new Promise((resolve) => {
      const tables = ["media", "categories", "options"];

      const query = tables
        .map((name) => `SELECT '${name.replace(/'/g, "''")}' AS name, COUNT(*) AS count FROM "${name.replace(/"/g, '""')}"`)
        .join(' UNION ALL ') + ' ORDER BY count DESC';

      // 3. Execute once and return [{ name: 'users', count: 1420 }, ...]
      this.db.prepare(query).all((err, rows) => {
        if (err) {
          console.error(err);
          return [];
        }

        resolve(Object.fromEntries(rows.map(({ name, count }) => [name, count])));
      });
    })
  }

  get_all_media() {
    return new Promise((resolve) => {
      const sql = 'SELECT * FROM media';

      this.db.all(sql, (err, rows) => {
        if (err) {
          console.error(err);
          return [];
        }

        resolve(rows);
      });
    });
  }

  add_or_update_media(id, name, splash_art_url) {
    return new Promise((resolve) => {
      const insert = this.db.prepare('INSERT INTO media (id, name, splash_art_url) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, splash_art_url = excluded.splash_art_url RETURNING id;');

      insert.get(id, name, splash_art_url, function (err, row) {
        if(err) {
          console.log(err);
          return;
        }

        insert.finalize();
        resolve(row.id);
      });
    });
  }

  get_media(id) {
    return new Promise((resolve) => {
      const query = this.db.prepare('SELECT * FROM media WHERE id = ?;');

      query.all(id, function (err, rows) {
        if (err) {
          console.log(err);
          return;
        }

        if (rows.length > 0) {
          resolve(rows[0]);
        }
      })
    })
  }

  delete_media(id) {
    const del = this.db.prepare('DELETE FROM media WHERE id = ?');

    del.run(id);
    del.finalize();
  }

  get_all_categories(mediaId) {
    return new Promise((resolve) => {
      const sql = this.db.prepare('SELECT * FROM categories WHERE media_id = ?');

      sql.all(mediaId, (err, rows) => {
        if (err) {
          console.error(err);
          return [];
        }

        resolve(rows);
      });
    });
  }

  add_or_update_category(id, mediaId, name) {
    return new Promise((resolve) => {
      const insert = this.db.prepare("INSERT INTO categories (id, name, media_id) VALUES(?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name RETURNING id;");

      insert.get(id, name, mediaId, function (err, row) {
        if(err) {
          console.log(err);
          return;
        }

        insert.finalize();
        resolve(row.id);
      });

    });

  }

  get_category(id) {
    return new Promise((resolve) => {
      const query = this.db.prepare('SELECT * FROM categories WHERE id = ?;');

      query.all(id, function (err, rows) {
        if (err) {
          console.log(err);
          return;
        }

        if (rows.length > 0) {
          resolve(rows[0]);
        }
      })
    })
  }

  delete_category(id) {
    const del = this.db.prepare("DELETE FROM categories WHERE id = ?");

    del.run(id);
    del.finalize();
  }

  get_all_options(categoryId) {
    return new Promise((resolve) => {
      const sql = this.db.prepare('SELECT * FROM options WHERE category_id = ?');

      sql.all(categoryId, (err, rows) => {
        if (err) {
          console.error(err);
          return [];
        }

        resolve(rows);
      });
    })
  }

  add_or_update_option(id, categoryId, name, iconUrl) {
    return new Promise((resolve) => {
      const insert = this.db.prepare("INSERT INTO options (id, name, category_id, icon_url) VALUES(?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, icon_url = excluded.icon_url RETURNING id;");

      insert.get(id, name, categoryId, iconUrl, function(err, row) {
        if(err) {
          console.log(err);
          return;
        }

        insert.finalize();
        resolve(row.id);
      });
    });
  }

  get_option(id) {
    return new Promise((resolve) => {
      const query = this.db.prepare('SELECT * FROM options WHERE id = ?;');

      query.all(id, function (err, rows) {
        if (err) {
          console.log(err);
          return;
        }

        if (rows.length > 0) {
          resolve(rows[0]);
        }
      })
    })
  }

  delete_option(id) {
    const del = this.db.prepare("DELETE FROM options WHERE id = ?");

    del.run(id);
    del.finalize();
  }
}
