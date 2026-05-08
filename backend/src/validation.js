const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordPattern = /^(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,16}$/;

export function validateUserPayload(body, { requirePassword = true, allowRole = false } = {}) {
  const errors = [];
  if (!body.name || body.name.trim().length < 20 || body.name.length > 60) {
    errors.push('Name must be between 20 and 60 characters.');
  }
  if (!body.email || !emailPattern.test(body.email)) {
    errors.push('Email must be valid.');
  }
  if (!body.address || body.address.length > 400) {
    errors.push('Address is required and must be at most 400 characters.');
  }
  if (requirePassword && !passwordPattern.test(body.password || '')) {
    errors.push('Password must be 8-16 characters and include one uppercase letter and one special character.');
  }
  if (allowRole && !['ADMIN', 'USER', 'OWNER'].includes(body.role)) {
    errors.push('Role must be ADMIN, USER, or OWNER.');
  }
  return errors;
}

export function validatePassword(password) {
  return passwordPattern.test(password || '')
    ? []
    : ['Password must be 8-16 characters and include one uppercase letter and one special character.'];
}

export function validateStorePayload(body) {
  const errors = [];
  if (!body.name || body.name.trim().length < 20 || body.name.length > 60) {
    errors.push('Store name must be between 20 and 60 characters.');
  }
  if (!body.email || !emailPattern.test(body.email)) {
    errors.push('Store email must be valid.');
  }
  if (!body.address || body.address.length > 400) {
    errors.push('Store address is required and must be at most 400 characters.');
  }
  return errors;
}
