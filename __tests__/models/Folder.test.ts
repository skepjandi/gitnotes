import { createFolder } from '../../src/models/Folder';

describe('createFolder', () => {
  const saved = createFolder({ name: 'Projects', parentId: null }, []);

  it('nests inside a saved folder', () => {
    expect(createFolder({ name: 'app', parentId: saved.id }, [saved]).path).toBe('/Projects/app');
  });

  it('nests inside a folder that only the repository has', () => {
    const input = { name: 'plants', parentId: 'repo:notes/home', parentPath: '/notes/home' };
    expect(createFolder(input, [saved]).path).toBe('/notes/home/plants');
  });
});
