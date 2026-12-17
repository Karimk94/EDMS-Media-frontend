import type { QueryKey } from '@tanstack/react-query';

export function hasSameQueryCriteria(
    previousKey: QueryKey | undefined,
    nextKey: QueryKey,
    pageIndex: number
): boolean {
    if (!previousKey || previousKey.length !== nextKey.length) {
        return false;
    }

    return previousKey.every((value, index) =>
        index === pageIndex || JSON.stringify(value) === JSON.stringify(nextKey[index])
    );
}
