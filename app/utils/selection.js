/**
 * Compute the next selection of a file list after a mouse click.
 *
 * - click: select only the clicked item
 * - command + click (or `toggle`): add/remove the clicked item
 * - shift + click: select everything between the anchor and the clicked item
 * - command + shift + click: add that range to the current selection
 *
 * @param {string[]} paths - paths of all the items, in the order they are displayed
 * @param {string[]} selected - currently selected paths
 * @param {string} path - path of the clicked item
 * @param {string|null} anchor - the item from which a range selection starts
 * @param {boolean} range - whether shift is pressed
 * @param {boolean} toggle - whether command is pressed, or a checkbox was clicked
 * @return {{selected: string[], anchor: string}}
 */
export const getNextSelection = ({
  paths,
  selected,
  path,
  anchor = null,
  range = false,
  toggle = false,
}) => {
  if (range && selected.length > 0) {
    const selectedSet = new Set(selected);
    const clickedIndex = paths.indexOf(path);
    let anchorIndex = paths.indexOf(anchor);

    // the anchor is unknown (eg: after "select all") or it is no longer listed
    if (anchorIndex < 0) {
      anchorIndex = paths.findIndex((a) => selectedSet.has(a));
    }

    if (clickedIndex > -1 && anchorIndex > -1) {
      const rangePaths = paths.slice(
        Math.min(anchorIndex, clickedIndex),
        Math.max(anchorIndex, clickedIndex) + 1
      );

      return {
        selected: toggle
          ? [...new Set([...selected, ...rangePaths])]
          : rangePaths,
        // keep the anchor so that the range can be readjusted with another shift + click
        anchor: paths[anchorIndex],
      };
    }
  }

  if (toggle) {
    return {
      selected: selected.includes(path)
        ? selected.filter((a) => a !== path)
        : [...selected, path],
      anchor: path,
    };
  }

  return { selected: [path], anchor: path };
};
