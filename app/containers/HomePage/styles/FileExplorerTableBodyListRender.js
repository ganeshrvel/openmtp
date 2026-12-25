export const tableCellFileExplorerTableRowsRender = {
  borderBottom: `unset`,
  [`&.checkboxCell`]: {
    width: 50,
  },
  [`&.nameCell`]: {
    width: '100%',
    paddingTop: 0,
    paddingBottom: 0,
  },
  [`&.sizeCell`]: {
    whiteSpace: `nowrap`,
    overflow: `hidden`,
    textOverflow: `ellipsis`,
    width: `auto`,
    minWidth: 100,
  },
  [`&.dateAddedCell`]: {
    whiteSpace: `nowrap`,
    overflow: `hidden`,
    textOverflow: `ellipsis`,
    width: `auto`,
    minWidth: 100,
    paddingRight: 10,
  },
};

export const styles = (_) => {
  return {
    tableRowSelected: {
      backgroundColor: 'rgba(41, 121, 255, 0.15) !important',
    },
    tableCell: tableCellFileExplorerTableRowsRender,
    checkbox: {
      padding: `4px 9px`,
    },
    fileTypeIconWrapper: {
      paddingTop: 4,
      paddingBottom: 4,
      paddingLeft: 2,
      textAlign: 'center',
    },
    fileTypeIcon: {
      verticalAlign: `middle`,
      height: 20,
      width: 'auto',
    },
    nameWrapper: {
      display: 'flex',
      alignItems: 'center',
    },
    // wrap the long file names instead of truncating them
    fileName: {
      marginLeft: 8,
      paddingTop: 4,
      paddingBottom: 4,
      whiteSpace: 'pre-wrap',
      overflowWrap: 'anywhere',
    },
  };
};
