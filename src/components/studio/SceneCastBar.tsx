import React, { useState } from 'react';
import { Image as ImageIcon, Plus, User, UserCheck, Users } from 'lucide-react';
import { Project } from '../../types/project';
import { Scene } from '../../types/scene';
import { Character } from '../../types/character';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

interface SceneCastBarProps {
  project: Project;
  scene: Scene;
  allCharacters: Character[];
  activeSceneCharIds: string[];
  mode: 'story' | 'image' | 'video';
  onToggleProjectChar: (charId: string) => void;
  onToggleSceneChar: (charId: string) => void;
  onInsertAlias?: (alias: string) => void;
  onNavigateCharacters: () => void;
}

export const SceneCastBar: React.FC<SceneCastBarProps> = ({
  project,
  scene,
  allCharacters,
  activeSceneCharIds,
  mode,
  onToggleProjectChar,
  onToggleSceneChar,
  onInsertAlias,
  onNavigateCharacters,
}) => {
  const [assignOpen, setAssignOpen] = useState(false);

  const projectCharIds = project.characterIds || [];
  const projectChars = allCharacters.filter((c) => projectCharIds.includes(c.id));
  const isManualOverride = Array.isArray(scene.characterIds);

  const hintText =
    mode === 'story'
      ? 'Click a character to include/exclude in this scene, or +@alias to insert into Visual Action.'
      : mode === 'image'
      ? 'Active cast & reference images included when generating this image prompt.'
      : 'Active cast & reference images sent with this video prompt.';

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px 12px',
          padding: '9px 12px',
          borderRadius: '8px',
          backgroundColor: 'var(--bg-primary)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '7px',
            minWidth: 0,
            flex: 1,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '11.5px',
              fontWeight: 600,
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginRight: '2px',
            }}
            title={hintText}
          >
            <Users size={13} /> Cast
          </span>

          {projectChars.length === 0 ? (
            <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              None assigned to this project yet.
            </span>
          ) : (
            projectChars.map((c) => {
              const isActive = activeSceneCharIds.includes(c.id);
              const thumb = c.referenceImages?.[0];
              const refCount = c.referenceImages?.length || 0;

              return (
                <div
                  key={c.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onToggleSceneChar(c.id)}
                    title={
                      isActive
                        ? `${c.name} is INCLUDED in Scene ${scene.sceneNumber} — click to exclude`
                        : `${c.name} is EXCLUDED from Scene ${scene.sceneNumber} — click to include`
                    }
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 9px 4px 5px',
                      borderRadius: '9999px',
                      border: `1px solid ${
                        isActive ? 'var(--border-accent)' : 'var(--border-default)'
                      }`,
                      backgroundColor: isActive
                        ? 'var(--accent-soft)'
                        : 'var(--bg-tertiary)',
                      color: isActive
                        ? 'var(--accent-primary)'
                        : 'var(--text-muted)',
                      fontSize: '12px',
                      fontWeight: 500,
                      cursor: 'pointer',
                      opacity: isActive ? 1 : 0.65,
                      transition: 'all var(--duration-fast)',
                    }}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={c.name}
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '9999px',
                          objectFit: 'cover',
                          display: 'block',
                        }}
                      />
                    ) : (
                      <User size={13} />
                    )}
                    <span
                      style={{
                        textDecoration: isActive ? 'none' : 'line-through',
                      }}
                    >
                      {c.name}
                    </span>
                    <span
                      className="font-mono"
                      style={{ fontSize: '10.5px', opacity: 0.85 }}
                    >
                      @{c.alias}
                    </span>
                    {refCount > 0 && isActive && (
                      <span
                        title={`${refCount} reference image${refCount > 1 ? 's' : ''} attached`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '2px',
                          fontSize: '10px',
                          color: 'var(--accent-success)',
                        }}
                      >
                        <ImageIcon size={10} />
                        {refCount}
                      </span>
                    )}
                  </button>

                  {mode === 'story' && isActive && onInsertAlias && (
                    <button
                      type="button"
                      onClick={() => onInsertAlias(c.alias)}
                      className="bf-pill font-mono"
                      style={{
                        cursor: 'pointer',
                        fontSize: '10.5px',
                        padding: '2px 6px',
                      }}
                      title={`Insert @${c.alias} into Visual Action`}
                    >
                      +@{c.alias}
                    </button>
                  )}
                </div>
              );
            })
          )}

          {projectChars.length > 0 && isManualOverride && (
            <span
              style={{
                fontSize: '11px',
                color: 'var(--text-muted)',
              }}
            >
              ({activeSceneCharIds.length}/{projectChars.length} in scene)
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <Button
            variant="secondary"
            size="sm"
            icon={<Plus size={12} />}
            onClick={() => setAssignOpen(true)}
            style={{ padding: '4px 9px', fontSize: '11.5px' }}
          >
            {projectChars.length === 0 ? 'Assign Cast' : 'Cast'}
          </Button>
          {projectChars.length === 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onNavigateCharacters}
              style={{ padding: '4px 8px', fontSize: '11.5px', color: 'var(--accent-primary)' }}
            >
              New Character
            </Button>
          )}
        </div>
      </div>

      <Modal
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={`Project Cast · ${project.name}`}
        size="sm"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            Assign Soul ID characters to inject their look and reference photos across scenes. You can toggle each character on or off per scene.
          </p>

          {allCharacters.length === 0 ? (
            <div
              style={{
                padding: '18px 14px',
                border: '1px dashed var(--border-default)',
                borderRadius: '8px',
                textAlign: 'center',
                fontSize: '12.5px',
                color: 'var(--text-muted)',
              }}
            >
              No characters in your studio yet. Create one in Cast (Soul ID).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: '260px', overflowY: 'auto' }}>
              {allCharacters.map((c) => {
                const assigned = projectCharIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onToggleProjectChar(c.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: `1px solid ${
                        assigned ? 'var(--accent-primary)' : 'var(--border-default)'
                      }`,
                      backgroundColor: assigned ? 'var(--accent-soft)' : 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    {c.referenceImages?.[0] ? (
                      <img
                        src={c.referenceImages[0]}
                        alt={c.name}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          objectFit: 'cover',
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          backgroundColor: 'var(--bg-tertiary)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: assigned ? 'var(--accent-primary)' : 'var(--text-muted)',
                          flexShrink: 0,
                        }}
                      >
                        <User size={15} />
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 600 }}>{c.name}</div>
                      <div className="font-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        @{c.alias}
                        {c.referenceImages?.length
                          ? ` · ${c.referenceImages.length} ref img${c.referenceImages.length > 1 ? 's' : ''}`
                          : ''}
                      </div>
                    </div>
                    <UserCheck
                      size={16}
                      style={{
                        color: assigned ? 'var(--accent-primary)' : 'var(--text-muted)',
                        opacity: assigned ? 1 : 0.35,
                        flexShrink: 0,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '10px',
            }}
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setAssignOpen(false);
                onNavigateCharacters();
              }}
              style={{ color: 'var(--accent-primary)' }}
            >
              Manage / Create Cast
            </Button>
            <Button variant="primary" size="sm" onClick={() => setAssignOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
