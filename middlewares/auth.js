function requireAuth(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        req.flash('error', 'Por favor inicia sesión para acceder a esta página');
        res.redirect('/login');
    }
}

function requireGuest(req, res, next) {
    if (!req.session.user) {
        next();
    } else {
        res.redirect('/equipos');
    }
}

module.exports = { requireAuth, requireGuest };