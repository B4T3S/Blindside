import { Router, urlencoded } from 'express';
import { DiscordAuthService } from '../service/discord_auth_service.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import multer from 'multer';
import { FileService } from '../service/file_service.js';

export function createAdminRouter(database) {
  const router = Router();
  const discord = new DiscordAuthService();
  const fileService = new FileService();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 20 * 1024 * 1024, // 20Mib
      files: 1
    },
    fileFilter: fileService.fileFilter
  });

  // Start Discord login
  router.get('/login', (req, res, next) => {
    const state = discord.generateState();

    req.session.oauthState = state;

    req.session.save(error => {
      if (error) return next(error);

      res.redirect(discord.getAuthorizationUrl(state));
    });
  });

  // Handle logouts
  router.get('/logout', (req, res) => {
    req.session.destroy(() => {
      res.redirect('/');
    });
  });

  // Discord OAuth callback
  router.get('/verify', async (req, res, next) => {
    try {
      const { code, state } = req.query;
      const expectedState = req.session.oauthState;

      delete req.session.oauthState;

      if (
        typeof code !== 'string' ||
        typeof state !== 'string' ||
        !expectedState ||
        state !== expectedState
      ) {
        return res.sendStatus(400);
      }

      const user = await discord.getUserFromCode(code);

      // Regenerate session to prevent session fixation
      req.session.regenerate(async (error) => {
        if (error) return next(error);

        req.session.userId = user.id;
        req.session.roles = await database.get_user_roles(user.id);

        req.session.save(error => {
          if (error) return next(error);

          res.redirect('/admin');
        });
      });
    } catch (error) {
      next(error);
    }
  });

  // All following routes require authentication
  router.use(requireAuth);

  // Protected routes

  router.get('/', requireRole('role_admin'), async (req, res) => {
    const tables = await database.get_db_counts();

    res.render('admin/dashboard.html.twig', {
      tables: tables,
      mediaCount: tables?.media ?? "N/A",
      categoryCount: tables?.categories ?? "N/A",
      optionCount: tables?.options ?? "N/A"
    });
  });

  router.get('/media/editor{/:mode}{/:type}{/:id}', requireRole('role_admin'), async (req, res) => {
    if (!['edit', 'new'].includes(req.params.mode)) {
      throw new Error('Mode has to be set to "edit" or "new"!');
    }

    if (!['media', 'category', 'option'].includes(req.params.type)) {
      throw new Error('Type has to be set to "media", "category" or "option"!');
    }

    if ((req.params.mode == 'edit' || ['category', 'option'].includes(req.params.type)) && !req.params.id) {
      throw new Error('ID needs to be set if mode is edit or the type is category/option!');
    }

    let oldName, oldImage;

    if (req.params.mode == 'edit') {
      let dbObject;

      switch (req.params.type) {
        case 'media':
          dbObject = await database.get_media(req.params.id);
          break;
        case 'category':
          dbObject = await database.get_category(req.params.id);
          break;
        case 'option':
          dbObject = await database.get_option(req.params.id);
          break;
      }

      oldName = dbObject.name;
      oldImage = req.params.type == 'media' ? dbObject.splash_art_url : dbObject.icon_url;
    }

    res.render('admin/editor.html.twig', {
      mode: req.params.mode,
      type: req.params.type,
      id: req.params.id,
      mediaInput: req.params.type != 'category',
      oldName,
      oldImage
    });
  });

  router.get('/media{/:media}{/:category}{/:option}', requireRole('role_admin'), async (req, res) => {
    const selectedMedia = req.params.media;
    const selectedCategory = req.params.category;
    const selectedOption = req.params.option;

    res.render('admin/media.html.twig', {
      hotReload: process.env.NODE_ENV !== 'production',
      games: await database.get_all_media(),
      categories: selectedMedia ? await database.get_all_categories(selectedMedia) : [],
      options: selectedCategory ? await database.get_all_options(selectedCategory) : [],
      selectedMedia: selectedMedia,
      selectedCategory: selectedCategory,
      selectedOption: selectedOption
    });
  });

  router.post('/api/media/:action{/:id}', [requireRole('role_admin'), urlencoded()], async (req, res) => {
    switch (req.params.action) {
      case "new":
      case "edit":
        if (!req.body.name || !req.body.url) {
          throw new Error('Missing parameter "name" or "url"!');
        }

        if (req.params.action == 'edit' && !req.body.id) {
          throw new Error('No ID passed for editing!');
        }

        const id = await database.add_or_update_media(req.body.id, req.body.name, req.body.url);
        if(!id)
          return res.redirect('/admin/media');

        return res.redirect(`/admin/media/${id}`);
      case "delete":
        database.delete_media(req.params.id);
        return res.redirect('/admin/media');
    }
  });

  router.post('/api/category/:action{/:id}', [requireRole('role_admin'), urlencoded()], async (req, res) => {
    switch (req.params.action) {
      case "new":
      case "edit":
        if (!req.body.name || !req.body.mediaId) {
          throw new Error('Missing parameter "name" or "mediaId"!');
        }

        if (req.params.action == 'edit' && !req.body.id) {
          throw new Error('No ID passed for editing!');
        }

        const id = await database.add_or_update_category(req.body.id, req.body.mediaId, req.body.name);
        if(!id)
            return res.redirect('/admin/media');

        return res.redirect(`/admin/media/${req.body.mediaId}/${id}`);
      case "delete":
        database.delete_category(req.params.id);
        return res.redirect('/admin/media');
    }
  });

  router.post('/api/option/:action{/:id}', [requireRole('role_admin'), urlencoded()], async (req, res) => {
    switch (req.params.action) {
      case "new":
      case "edit":
        if (!req.body.name || !req.body.url || !req.body.categoryId) {
          throw new Error('Missing parameter "name", "url" or "categoryId"!');
        }

        if (req.params.action == 'edit' && !req.body.id) {
          throw new Error('No ID passed for editing!');
        }

        const id = await database.add_or_update_option(req.body.id, req.body.categoryId, req.body.name, req.body.url);
        if(!id)
          return res.redirect('/admin/media');

        return res.redirect(`/admin/media/${req.body.mediaId}/${req.body.categoryId}/${id}`);
      case "delete":
        database.delete_option(req.params.id);
        return res.redirect('/admin/media');
    }
  });

  router.post('/api/upload', [upload.single('uploaded_file'), requireRole('role_admin')], async (req, res) => {
    if (!req.file) {
      throw new Error('No file uploaded!');
    }

    fileService.upload(req.file).then(filename => {
      res.json({
        'url': `/static/assets/custom/${filename}`
      });
    });
  });

  // Deny unknown admin paths rather than falling through
  router.use((_, res) => {
    res.sendStatus(404);
  });

  return router;
}
