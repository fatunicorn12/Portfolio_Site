import React from 'react';
import { ExplorerShell, TaskLink, TaskPaneCard } from '../chrome';
import type { DesktopActions } from '../config';

export function RecycleBin({ actions }: { actions: DesktopActions }) {
  return (
    <ExplorerShell
      address="Recycle Bin"
      addressIcon="recycle"
      status="0 objects"
      taskPane={
        <>
          <TaskPaneCard title="Recycle Bin Tasks" special>
            <TaskLink icon="recycle" disabled>
              Empty the Recycle Bin
            </TaskLink>
            <TaskLink icon="back" disabled>
              Restore all items
            </TaskLink>
          </TaskPaneCard>
          <TaskPaneCard title="Other Places">
            <TaskLink icon="folder" onClick={() => actions.open('projects')}>
              My Projects
            </TaskLink>
            <TaskLink icon="notepad" onClick={() => actions.open('about')}>
              About Me.txt
            </TaskLink>
          </TaskPaneCard>
        </>
      }
    >
      {null}
    </ExplorerShell>
  );
}
