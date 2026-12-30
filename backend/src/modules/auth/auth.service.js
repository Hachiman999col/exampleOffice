import { httpError } from '../../shared/errors.js';
import { verifyPassword } from '../../shared/passwords.js';
import { ROLES } from '../../shared/roles.js';
import { attachCompanies, USER_COLUMNS } from '../users/users.service.js';

export async function loginUser(app, { email, password }) {
  const { rows } = await app.db.general.query(
    `SELECT ${USER_COLUMNS}, password FROM users WHERE lower(email) = lower($1) LIMIT 1`,
    [email.trim()]
  );
  const user = rows[0];

  const invalidCredentials = () => httpError(401, 'Correo o contraseña incorrectos.');
  if (!user) throw invalidCredentials();

  const passwordOk = await verifyPassword(password, user.password);
  if (!passwordOk) throw invalidCredentials();

  if (!user.active) throw httpError(403, 'El usuario está desactivado.');

  delete user.password;
  const [withCompanies] = await attachCompanies(app, user);

  if (withCompanies.Rol !== ROLES.SYSTEM_ADMIN) {
    const activeCompanies = withCompanies.companies.filter((company) => company.active);
    if (activeCompanies.length === 0) {
      throw httpError(403, 'El usuario no pertenece a una empresa activa.');
    }
  }

  return withCompanies;
}
