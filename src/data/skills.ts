export interface Skill {
  name: string;
  category: string;
}

export const skills: Skill[] = [
  // Frontend
  { name: 'JavaScript', category: 'Frontend' },
  { name: 'TypeScript', category: 'Frontend' },
  { name: 'React', category: 'Frontend' },
  { name: 'Next.js', category: 'Frontend' },

  // Backend
  { name: 'Node.js', category: 'Backend' },
  { name: 'Python', category: 'Backend' },

  // Frameworks / Libraries
  { name: 'Express.js', category: 'Frameworks / Libraries' },
  { name: 'Django', category: 'Frameworks / Libraries' },
  { name: 'Flask', category: 'Frameworks / Libraries' },

  // Database
  { name: 'PostgreSQL', category: 'Database' },
  { name: 'MongoDB', category: 'Database' },

  // DevOps
  { name: 'Docker', category: 'DevOps' },

  // Tools
  { name: 'Git', category: 'Tools' },
  { name: 'VS Code', category: 'Tools' },
  { name: 'Postman', category: 'Tools' },
];

// Display order of the categories
export const skillCategories = [
  'Frontend',
  'Backend',
  'Frameworks / Libraries',
  'Database',
  'DevOps',
  'Tools',
];
