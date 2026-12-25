/* eslint no-case-declarations: off */

import React, { PureComponent, Fragment } from 'react';
import { ipcRenderer } from 'electron';
import classNames from 'classnames';
import { withStyles } from '@material-ui/core/styles';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import { styles } from '../styles/ToolbarAreaPane';
import { withReducer } from '../../../store/reducers/withReducer';
import reducers from '../reducers';
import {
  listDirectory,
  churnMtpBuffer,
  churnLocalBuffer,
  actionChangeMtpStorage,
  getSelectedStorageIdFromState,
  reloadDirList,
  getSelectedStorage,
  setFileTransferProgress,
  clearFileTransfer,
} from '../actions';
import {
  makeDirectoryLists,
  makeMtpDevice,
  makeMtpStoragesList,
  makeSidebarFavouriteList,
  makeToolbarList,
  makeCurrentBrowsePath,
  makeFocussedFileExplorerDeviceType,
} from '../selectors';
import {
  makeAppThemeMode,
  makeHideHiddenFiles,
  makeMtpMode,
  makeShowLocalPaneOnLeftSide,
} from '../../Settings/selectors';
import {
  BUY_ME_A_COFFEE_URL,
  DEVICES_DEFAULT_PATH,
  DEVICES_LABEL,
  SUPPORT_PAYPAL_URL,
} from '../../../constants';
import { selectMtpMode, toggleSettings } from '../../Settings/actions';
import { toggleWindowSizeOnDoubleClick } from '../../../helpers/titlebarDoubleClick';
import ToolbarBody from './ToolbarBody';
import { openExternalUrl } from '../../../utils/url';
import { APP_GITHUB_URL } from '../../../constants/meta';
import { pathUp } from '../../../utils/files';
import {
  DEVICE_TYPE,
  FILE_TRANSFER_DIRECTION,
  MTP_MODE,
} from '../../../enums';
import { log } from '../../../utils/log';
import fileExplorerController from '../../../data/file-explorer/controllers/FileExplorerController';
import { checkIf } from '../../../utils/checkIf';
import { analyticsService } from '../../../services/analytics';
import { EVENT_TYPE } from '../../../enums/events';
import { IpcEvents } from '../../../services/ipc-events/IpcEventType';
import { getRemoteWindow } from '../../../helpers/remoteWindowHelpers';
import {
  arrayAverage,
  getPluralText,
  isArray,
  niceBytes,
  springTruncate,
} from '../../../utils/funcs';

const remote = getRemoteWindow();
const { dialog, getCurrentWindow } = remote;

class ToolbarAreaPane extends PureComponent {
  constructor(props) {
    super(props);
    this.initialState = {
      toggleDrawer: false,
      toggleDeleteConfirmDialog: false,
      toggleMtpStorageSelectionDialog: false,
      toggleMtpModeSelectionDialog: false,
    };
    this.state = {
      ...this.initialState,
    };
  }

  componentWillMount() {
    ipcRenderer.on(
      'fileExplorerToolbarActionCommunication',
      this.fileExplorerToolbarActionCommunicationEvent
    );
  }

  componentWillUnmount() {
    ipcRenderer.removeListener(
      'fileExplorerToolbarActionCommunication',
      this.fileExplorerToolbarActionCommunicationEvent
    );
  }

  fileExplorerToolbarActionCommunicationEvent = (event, { ...args }) => {
    const { deviceType } = this.props;
    const { type, deviceType: _focussedFileExplorerDeviceType } = args;

    if (deviceType !== _focussedFileExplorerDeviceType) {
      return null;
    }

    this._handleToolbarAction(type, true);
  };

  _handleDoubleClickToolBar = (event) => {
    if (event.target !== event.currentTarget) {
      return null;
    }

    toggleWindowSizeOnDoubleClick();
  };

  _handleToggleDrawer = (status) => () => {
    this.setState({
      toggleDrawer: status,
    });
  };

  _handleToggleDeleteConfirmDialog = (status) => {
    const { deviceType } = this.props;

    const dialogStatus = status ? 'OPEN' : 'CLOSE';
    const deviceTypeUpperCase = deviceType.toUpperCase();

    this.setState({
      toggleDeleteConfirmDialog: status,
    });

    analyticsService.sendEvent(
      EVENT_TYPE[`${deviceTypeUpperCase}_DELETE_DIALOG_${dialogStatus}`],
      {}
    );
  };

  _handleToggleMtpStorageSelectionDialog = (status) => {
    const dialogStatus = status ? 'OPEN' : 'CLOSE';

    this.setState({
      toggleMtpStorageSelectionDialog: status,
    });

    analyticsService.sendEvent(
      EVENT_TYPE[`MTP_TOOLBAR_STORAGE_DIALOG_${dialogStatus}`],
      {}
    );
  };

  _handleToggleMtpModeSelectionDialog = (status) => {
    const dialogStatus = status ? 'OPEN' : 'CLOSE';

    this.setState({
      toggleMtpModeSelectionDialog: status,
    });

    analyticsService.sendEvent(
      EVENT_TYPE[`MTP_TOOLBAR_MTP_MODE_DIALOG_${dialogStatus}`],
      {}
    );
  };

  _handleMtpStoragesListClick = ({ ...args }) => {
    const {
      actionCreateSetMtpStorage,
      mtpStoragesList,
      deviceType,
      hideHiddenFiles,
    } = this.props;

    const { selectedValue, triggerChange } = args;

    if (triggerChange) {
      analyticsService.sendEvent(EVENT_TYPE.MTP_TOOLBAR_STORAGE_SELECTED, {
        'Current Storage': getSelectedStorage(mtpStoragesList)?.data,
        'Selected Storage': selectedValue,
      });
    }

    this._handleToggleMtpStorageSelectionDialog(false);

    if (!triggerChange) {
      return null;
    }

    actionCreateSetMtpStorage(
      { selectedValue, mtpStoragesList },
      {
        filePath: DEVICES_DEFAULT_PATH.mtp,
        ignoreHidden: hideHiddenFiles[deviceType],
      },
      deviceType
    );
  };

  _handleMtpModeSelectionDialogClick = ({ ...args }) => {
    const { actionCreateSelectMtpMode, deviceType, mtpMode } = this.props;
    const { selectedValue, triggerChange } = args;

    if (triggerChange) {
      analyticsService.sendEvent(EVENT_TYPE.MTP_MODE_SELECTED, {
        'Current MTP Mode': mtpMode,
        'Selected MTP Mode': selectedValue,
      });
    }

    this._handleToggleMtpModeSelectionDialog(false);

    if (!triggerChange) {
      return null;
    }

    actionCreateSelectMtpMode({ value: selectedValue }, deviceType);
  };

  _handleDeleteConfirmDialog = (confirm) => {
    const { deviceType } = this.props;

    this._handleToggleDeleteConfirmDialog(false);
    if (!confirm) {
      return null;
    }

    this._handleDelFiles({ deviceType });
  };

  _handleToggleSettings = () => {
    const { actionCreateToggleSettings } = this.props;

    actionCreateToggleSettings(true);
  };

  _handleOpenGitHubRepo = () => {
    openExternalUrl(APP_GITHUB_URL);
  };

  _handleOpenBuyMeACoffee = () => {
    openExternalUrl(BUY_ME_A_COFFEE_URL);
  };

  _handleOpenSupportUsingPaypal = () => {
    openExternalUrl(SUPPORT_PAYPAL_URL);
  };

  _handleToolbarAction = (itemType, isAccelerator = false) => {
    checkIf(isAccelerator, 'boolean');

    const {
      currentBrowsePath,
      deviceType,
      hideHiddenFiles,
      actionCreateReloadDirList,
    } = this.props;

    let filePath = '/';
    const deviceTypeUpperCase = deviceType.toUpperCase();
    const actionOrigin = isAccelerator ? 'KEYMAP' : 'TOOLBAR';

    switch (itemType) {
      case 'up':
        filePath = pathUp(currentBrowsePath[deviceType]);
        this._handleListDirectory({ filePath, deviceType });

        analyticsService.sendEvent(
          EVENT_TYPE[`${deviceTypeUpperCase}_${actionOrigin}_FOLDER_UP`],
          {}
        );

        break;

      case 'refresh':
        filePath = currentBrowsePath[deviceType];
        actionCreateReloadDirList({
          filePath,
          ignoreHidden: hideHiddenFiles[deviceType],
          deviceType,
        });

        analyticsService.sendEvent(
          EVENT_TYPE[`${deviceTypeUpperCase}_${actionOrigin}_REFRESH`],
          {}
        );

        break;

      case 'delete':
        this._handleToggleDeleteConfirmDialog(true);

        break;

      case 'download':
        this._handleDownloadFiles();

        break;

      case 'storage':
        this._handleToggleMtpStorageSelectionDialog(true);

        break;

      case 'settings':
        this._handleToggleSettings(true);

        break;

      case 'gitHub':
        this._handleOpenGitHubRepo();

        analyticsService.sendEvent(
          EVENT_TYPE[`${deviceTypeUpperCase}_${actionOrigin}_GITHUB_TAP`],
          {}
        );
        break;

      case 'buyMeACoffee':
        this._handleOpenBuyMeACoffee();
        analyticsService.sendEvent(EVENT_TYPE.BUY_ME_A_COFFEE, {});

        break;

      case 'paypal':
        this._handleOpenSupportUsingPaypal();
        analyticsService.sendEvent(EVENT_TYPE.SUPPORT_USING_PAYPAL, {});

        break;

      case 'mtpMode':
        this._handleToggleMtpModeSelectionDialog(true);

        break;

      case 'faqs':
        this._handleFaqsBtn();

        break;

      default:
        break;
    }
  };

  _handleListDirectory = ({ filePath, deviceType, isSidemenu = false }) => {
    const { actionCreateListDirectory, hideHiddenFiles } = this.props;

    actionCreateListDirectory(
      {
        filePath,
        ignoreHidden: hideHiddenFiles[deviceType],
      },
      deviceType
    );
    if (isSidemenu) {
      this._handleToggleDrawer(false)();
    }
  };

  _handleDelFiles = ({ deviceType }) => {
    const {
      directoryLists,
      actionCreateDelFiles,
      hideHiddenFiles,
      currentBrowsePath,
    } = this.props;

    actionCreateDelFiles(
      {
        fileList: directoryLists[deviceType].queue.selected,
        deviceType,
      },
      {
        filePath: currentBrowsePath[deviceType],
        ignoreHidden: hideHiddenFiles[deviceType],
      }
    );
  };

  _handleDownloadFiles = async () => {
    const {
      directoryLists,
      deviceType,
      actionCreateDownloadFiles,
      hideHiddenFiles,
    } = this.props;

    const fileList = directoryLists[deviceType].queue.selected;

    if (!isArray(fileList) || fileList.length < 1) {
      return null;
    }

    analyticsService.sendEvent(EVENT_TYPE.MTP_TOOLBAR_DOWNLOAD, {});

    const { canceled, filePaths } = await dialog.showOpenDialog(
      getCurrentWindow(),
      {
        title: 'Select a folder to download the files to',
        buttonLabel: 'Download',
        properties: ['openDirectory', 'createDirectory'],
      }
    );

    if (canceled || !isArray(filePaths) || filePaths.length < 1) {
      analyticsService.sendEvent(
        EVENT_TYPE.MTP_TOOLBAR_DOWNLOAD_DIALOG_CANCELLED,
        {}
      );

      return null;
    }

    const destinationFolder = filePaths[0];

    actionCreateDownloadFiles(
      {
        fileList,
        destinationFolder,
      },
      {
        filePath: destinationFolder,
        ignoreHidden: hideHiddenFiles[DEVICE_TYPE.local],
      }
    );
  };

  _handleFaqsBtn = () => {
    ipcRenderer.send(IpcEvents.OPEN_FAQS_WINDOW);

    analyticsService.sendEvent(EVENT_TYPE.LOCAL_TOOLBAR_FAQS, {});
  };

  render() {
    const {
      classes: styles,
      deviceType,
      directoryLists,
      focussedFileExplorerDeviceType,
      appThemeMode,
      showLocalPaneOnLeftSide,
      mtpMode,
      ...parentProps
    } = this.props;

    const {
      toggleDrawer,
      toggleDeleteConfirmDialog,
      toggleMtpStorageSelectionDialog,
      toggleMtpModeSelectionDialog,
    } = this.state;

    const { isLoaded: isLoadedDirectoryLists } = directoryLists[deviceType];

    return (
      <Fragment>
        <ToolbarBody
          styles={styles}
          directoryLists={directoryLists}
          deviceType={deviceType}
          isLoadedDirectoryLists={isLoadedDirectoryLists}
          toggleDeleteConfirmDialog={toggleDeleteConfirmDialog}
          toggleMtpStorageSelectionDialog={toggleMtpStorageSelectionDialog}
          toggleMtpModeSelectionDialog={toggleMtpModeSelectionDialog}
          toggleDrawer={toggleDrawer}
          appThemeMode={appThemeMode}
          showLocalPaneOnLeftSide={showLocalPaneOnLeftSide}
          mtpMode={mtpMode}
          onDeleteConfirmDialog={this._handleDeleteConfirmDialog}
          onMtpStoragesListClick={this._handleMtpStoragesListClick}
          onMtpModeSelectionDialogClick={
            this._handleMtpModeSelectionDialogClick
          }
          onToggleDrawer={this._handleToggleDrawer}
          onListDirectory={this._handleListDirectory}
          onDoubleClickToolBar={this._handleDoubleClickToolBar}
          onToolbarAction={this._handleToolbarAction}
          {...parentProps}
        />
        <div
          className={classNames({
            [styles.focussedFileExplorer]:
              focussedFileExplorerDeviceType.value === deviceType,
          })}
        />
      </Fragment>
    );
  }
}

const mapDispatchToProps = (dispatch, _) =>
  bindActionCreators(
    {
      actionCreateListDirectory:
        ({ ...args }, deviceType) =>
        (_, getState) => {
          dispatch(listDirectory({ ...args }, deviceType, getState));
        },

      actionCreateReloadDirList:
        ({ filePath, ignoreHidden, deviceType }) =>
        (_, getState) => {
          checkIf(deviceType, 'string');

          dispatch(
            reloadDirList(
              {
                filePath,
                ignoreHidden,
                deviceType,
              },
              getState
            )
          );
        },

      actionCreateDelFiles:
        ({ fileList, deviceType }, { ...listDirectoryArgs }) =>
        async (_, getState) => {
          try {
            const { mtpMode } = getState().Settings;

            switch (deviceType) {
              case DEVICE_TYPE.local:
                const {
                  error: localError,
                  stderr: localStderr,
                  data: localData,
                } = await fileExplorerController.deleteFiles({
                  deviceType,
                  fileList,
                  storageId: null,
                });

                dispatch(
                  churnLocalBuffer({
                    deviceType,
                    error: localError,
                    stderr: localStderr,
                    data: localData,
                    onSuccess: () => {
                      dispatch(
                        listDirectory(
                          { ...listDirectoryArgs },
                          deviceType,
                          getState
                        )
                      );
                    },
                  })
                );
                break;
              case DEVICE_TYPE.mtp:
                const storageId = getSelectedStorageIdFromState(
                  getState().Home
                );
                const {
                  error: mtpError,
                  stderr: mtpStderr,
                  data: mtpData,
                } = await fileExplorerController.deleteFiles({
                  deviceType,
                  fileList,
                  storageId,
                });

                dispatch(
                  churnMtpBuffer({
                    deviceType,
                    error: mtpError,
                    stderr: mtpStderr,
                    data: mtpData,
                    mtpMode,
                    onSuccess: () => {
                      dispatch(
                        listDirectory(
                          { ...listDirectoryArgs },
                          deviceType,
                          getState
                        )
                      );
                    },
                  })
                );
                break;
              default:
                break;
            }
          } catch (e) {
            log.error(e);
          }
        },

      actionCreateDownloadFiles:
        ({ fileList, destinationFolder }, { filePath, ignoreHidden }) =>
        (_, getState) => {
          let sessionElapsedTime = 0;
          const sessionTransferSpeeds = [];
          let sessionTotalFiles = 0;
          let sessionTransferDirection;

          try {
            const { mtpMode, filesPreprocessingBeforeTransfer } =
              getState().Settings;
            const storageId = getSelectedStorageIdFromState(getState().Home);

            analyticsService.sendEvent(EVENT_TYPE.FILE_TRANSFER_STARTED, {});

            // on pre process callback for file transfer
            const onPreprocess = ({ fullPath }) => {
              const bodyText1 = `Processing "${
                springTruncate(fullPath, 45).truncatedText
              }"`;

              getCurrentWindow().setProgressBar(0);
              dispatch(
                setFileTransferProgress({
                  titleText: `Copying files to ${
                    DEVICES_LABEL[DEVICE_TYPE.local]
                  }...`,
                  bottomText: `If file processing is taking too much time, you may disable it from 'Settings' > 'FILE MANAGER' > 'Display overall progress on the file transfer screen'`,
                  toggle: true,
                  values: [
                    {
                      bodyText1,
                      bodyText2: null,
                      percentage: 0,
                      variant: `indeterminate`,
                    },
                  ],
                })
              );
            };

            // on progress callback for file transfer
            const onProgress = ({
              elapsedTime,
              speed,
              activeFileProgress,
              currentFile,
              activeFileSize,
              activeFileSizeSent,
              totalFiles,
              filesSent,
              totalFileSize,
              totalFileSizeSent,
              totalFileProgress,
              direction,
            }) => {
              let windowProgressBar = 0;
              let bodyText1 = 0;
              let progressText = 0;

              let progressInfo = [];

              sessionElapsedTime = elapsedTime;
              sessionTotalFiles = totalFiles;
              sessionTransferDirection = direction;

              /// file transfer progress on legacy mode
              if (mtpMode === MTP_MODE.legacy) {
                bodyText1 = `${Math.floor(activeFileProgress)}% complete of "${
                  springTruncate(currentFile, 45).truncatedText
                }"`;
                progressText = `${niceBytes(activeFileSizeSent)} / ${niceBytes(
                  activeFileSize
                )}`;
                windowProgressBar = activeFileProgress / 100;

                sessionTransferSpeeds.push(parseFloat(speed) / 1000 / 1000);

                const _speed = speed ? `${niceBytes(speed)}` : `--`;

                progressInfo = [
                  {
                    bodyText1,
                    bodyText2: `Elapsed: ${elapsedTime} | Progress: ${progressText} @ ${_speed}/sec`,
                    variant: `determinate`,
                    percentage: activeFileProgress,
                  },
                ];
              } else {
                checkIf(direction, 'string');
                checkIf(direction, 'inObjectValues', FILE_TRANSFER_DIRECTION);

                sessionTransferSpeeds.push(parseFloat(speed));

                // active file progress
                bodyText1 = `${Math.floor(activeFileProgress)}% complete of "${
                  springTruncate(currentFile, 45).truncatedText
                }"`;
                progressText = `${niceBytes(activeFileSizeSent)} / ${niceBytes(
                  activeFileSize
                )}`;
                const elapsedTimeText = `Elapsed: ${elapsedTime} | `;

                progressInfo = [
                  {
                    bodyText1,
                    bodyText2: `${
                      !filesPreprocessingBeforeTransfer[direction]
                        ? elapsedTimeText
                        : ''
                    }Progress: ${progressText} @ ${speed} MB/sec`,
                    variant: `determinate`,
                    percentage: activeFileProgress,
                  },
                ];
                windowProgressBar = activeFileProgress / 100;

                /// if preprocessing of file transfer is enabled then show total file transfer information as well
                if (filesPreprocessingBeforeTransfer[direction]) {
                  // if preprocessing of file transfer is enabled then [windowProgressBar]
                  // progress value should be the [totalFileProgress] else [activeFileProgress] will be used
                  windowProgressBar = totalFileProgress / 100;

                  const bodyText1 = `${filesSent} of ${totalFiles} ${getPluralText(
                    'file',
                    totalFiles
                  )} copied | ${Math.floor(totalFileProgress)}% completed`;
                  const progressText = `${niceBytes(
                    totalFileSizeSent
                  )} / ${niceBytes(totalFileSize)}`;

                  progressInfo.push({
                    bodyText1,
                    bodyText2: `${elapsedTimeText}Progress: ${progressText}`,
                    variant: `determinate`,
                    percentage: totalFileProgress,
                  });
                }
              }

              getCurrentWindow().setProgressBar(windowProgressBar);
              dispatch(
                setFileTransferProgress({
                  titleText: `Copying files to ${
                    DEVICES_LABEL[DEVICE_TYPE.local]
                  }...`,
                  bottomText: null,
                  toggle: true,
                  values: progressInfo,
                })
              );
            };

            // on error callback for file transfer
            const onError = ({ error, stderr, data }) => {
              dispatch(
                churnMtpBuffer({
                  deviceType: DEVICE_TYPE.mtp,
                  error,
                  stderr,
                  data,
                  mtpMode,
                  onSuccess: () => {
                    getCurrentWindow().setProgressBar(-1);
                    dispatch(clearFileTransfer());
                    dispatch(
                      listDirectory(
                        { filePath, ignoreHidden },
                        DEVICE_TYPE.local,
                        getState
                      )
                    );
                  },
                })
              );

              analyticsService.sendEvent(EVENT_TYPE.FILE_TRANSFER_ERROR, {});
            };

            // on completed callback for file transfer
            const onCompleted = () => {
              getCurrentWindow().setProgressBar(-1);
              dispatch(clearFileTransfer());
              dispatch(
                listDirectory(
                  { filePath, ignoreHidden },
                  DEVICE_TYPE.local,
                  getState
                )
              );

              analyticsService.sendEvent(EVENT_TYPE.FILE_TRANSFER_COMPLETED, {
                'Transfer direction': sessionTransferDirection,
                'Total files': sessionTotalFiles,
                'Average transfer speed': `${arrayAverage(
                  sessionTransferSpeeds
                )} MB/s`,
                'Elapsed time': sessionElapsedTime,
                'Is files preprocessing enabled':
                  filesPreprocessingBeforeTransfer[sessionTransferDirection],
              });
            };

            fileExplorerController.transferFiles({
              deviceType: DEVICE_TYPE.mtp,
              destination: destinationFolder,
              storageId,
              fileList,
              direction: FILE_TRANSFER_DIRECTION.download,
              onCompleted,
              onError,
              onProgress,
              onPreprocess,
            });
          } catch (e) {
            log.error(e);
          }
        },

      actionCreateSetMtpStorage: (
        { selectedValue, mtpStoragesList },
        { ...listDirArgs },
        deviceType
      ) =>
        function (_, getState) {
          if (Object.keys(mtpStoragesList).length < 1) {
            return null;
          }

          let _mtpStoragesList = {};

          Object.keys(mtpStoragesList).map((a) => {
            const item = mtpStoragesList[a];
            let _selectedValue = false;

            if (selectedValue === a) {
              _selectedValue = true;
            }

            _mtpStoragesList = {
              ...mtpStoragesList,
              ..._mtpStoragesList,
              [a]: {
                ...item,
                selected: _selectedValue,
              },
            };

            return null;
          });

          dispatch(actionChangeMtpStorage({ ..._mtpStoragesList }));
          dispatch(listDirectory({ ...listDirArgs }, deviceType, getState));
        },

      actionCreateSelectMtpMode:
        ({ value }, deviceType) =>
        (_, getState) => {
          checkIf(value, 'string');
          checkIf(deviceType, 'string');

          dispatch(
            selectMtpMode({ value, reportEvent: false }, deviceType, getState)
          );
        },
      actionCreateToggleSettings: (data) => (_, __) => {
        dispatch(toggleSettings(data));
      },
    },
    dispatch
  );

const mapStateToProps = (state, __) => {
  return {
    sidebarFavouriteList: makeSidebarFavouriteList(state),
    mtpDevice: makeMtpDevice(state),
    toolbarList: makeToolbarList(state),
    currentBrowsePath: makeCurrentBrowsePath(state),
    hideHiddenFiles: makeHideHiddenFiles(state),
    directoryLists: makeDirectoryLists(state),
    mtpStoragesList: makeMtpStoragesList(state),
    focussedFileExplorerDeviceType: makeFocussedFileExplorerDeviceType(state),
    appThemeMode: makeAppThemeMode(state),
    mtpMode: makeMtpMode(state),
    showLocalPaneOnLeftSide: makeShowLocalPaneOnLeftSide(state),
  };
};

export default withReducer(
  'Home',
  reducers
)(
  connect(
    mapStateToProps,
    mapDispatchToProps
  )(withStyles(styles)(ToolbarAreaPane))
);
