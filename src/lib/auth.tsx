const DEMO_USERS: Array<{ password: string; user: User }> = [
  {
    password: 'Milan@2027',
    user: {
      id: 1,
      name: 'Administrator',
      email: 'admin@milan.in',
      role: 'admin',
      active: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    },
  },
  {
    password: 'Staff@2027',
    user: {
      id: 2,
      name: 'Operator',
      email: 'staff@milan.in',
      role: 'staff',
      active: true,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    },
  },
];
