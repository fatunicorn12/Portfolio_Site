import React from 'react';
import { Badge } from './ui/badge';
import { skills, skillCategories } from '../data/skills';

export function SkillsGrid() {
  return (
    <div className="space-y-6">
      {skillCategories.map(category => {
        const categorySkills = skills.filter(skill => skill.category === category);
        
        // Only render if there are skills in this category
        if (categorySkills.length === 0) return null;
        
        return (
          <div key={category} className="space-y-3">
            <h3 className="text-lg font-mono text-green-400 border-b border-green-400/30 pb-2">
              {category}
            </h3>
            <div className="flex flex-wrap gap-2">
              {categorySkills.map(skill => (
                <Badge 
                  key={skill.name} 
                  variant="outline" 
                  className="bg-gray-800/50 text-gray-200 border-gray-600 hover:bg-gray-700 hover:border-green-400/50 transition-colors px-3 py-1"
                >
                  {skill.name}
                </Badge>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
