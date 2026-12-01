import React from 'react';
import { MenuBar } from '../chrome';

const ABOUT_TEXT = `About Me
========

Background
----------
I'm a passionate full-stack developer with years of experience building web applications, games, and random projects that users love. I enjoy the entire process from conception to deployment.

When I'm not coding, you'll find me exploring new technologies, playing all types of games, or enjoying the outdoors.

Quick Facts
-----------
Location:       Los Angeles, CA
Degree:         B.S. in CS, Minor in Mathematics
Experience:     5+ Years
Current Focus:  Leetcode Grind :-)
`;

export function AboutNotepad() {
  return (
    <>
      <MenuBar items={['File', 'Edit', 'Format', 'View', 'Help']} />
      <textarea className="xp-notepad__text" value={ABOUT_TEXT} readOnly spellCheck={false} aria-label="About Me" />
    </>
  );
}
