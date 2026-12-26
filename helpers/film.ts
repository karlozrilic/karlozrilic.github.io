// rows of film in "Behind the camera"
export const MAX_PER_ROW = 4;

// Shots have to be in order. What doesn't fit in a row goes on in the next one
export function toRows<T extends { row?: number }>(shots: T[]) {
    const rows: T[][] = [];
    const left: T[] = [];
    for (const row of new Set(shots.map(shot => shot.row))) {
        left.push(...shots.filter(shot => shot.row === row));
        rows.push(left.splice(0, MAX_PER_ROW));
    }
    while (left.length) rows.push(left.splice(0, MAX_PER_ROW));
    return rows;
}
