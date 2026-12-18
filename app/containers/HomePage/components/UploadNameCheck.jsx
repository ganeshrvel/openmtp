import React, { PureComponent } from 'react';
import Button from '@material-ui/core/Button';
import {
  Confirm,
  Notification,
  ProgressBar,
} from '../../../components/DialogBox';
import {
  ANDROID_NAME_BYTES,
  KALAM_NAME_CHARACTERS,
  checkUploadNames,
} from '../../../helpers/checkUploadNames';

class UploadNameCheck extends PureComponent {
  constructor(props) {
    super(props);
    this.state = { scanning: false, result: null, error: null };
    this.controller = new AbortController();
  }

  async componentDidMount() {
    const { sources, mtpMode, onComplete } = this.props;
    const { signal } = this.controller;

    // Avoid flashing a dialog for small selections.
    this.timer = setTimeout(() => this.setState({ scanning: true }), 350);

    try {
      const result = await checkUploadNames(sources, mtpMode, signal);

      if (signal.aborted) {
        return;
      }

      if (!result.count) {
        onComplete(true);
      } else {
        this.setState({ result });
      }
    } catch (error) {
      if (!signal.aborted) {
        this.setState({ error });
      }
    } finally {
      clearTimeout(this.timer);
    }
  }

  componentWillUnmount() {
    clearTimeout(this.timer);
    this.controller.abort();
  }

  _cancel = () => {
    const { onComplete } = this.props;

    onComplete(false);
  };

  render() {
    const { onComplete } = this.props;
    const { error, scanning, result } = this.state;

    if (error) {
      return (
        <Notification
          trigger
          titleText="Could not check upload names"
          bodyText={
            error.path
              ? `Check that you can read "${error.path}" and try again.`
              : 'Check that you can read the selected items and try again.'
          }
          onClickHandler={this._cancel}
        />
      );
    }

    if (!result) {
      return scanning ? (
        <ProgressBar
          trigger
          fullWidthDialog
          maxWidthDialog="xs"
          titleText="Checking file and folder names…"
          values={[{ variant: 'indeterminate' }]}
        >
          <Button onClick={this._cancel}>Cancel</Button>
        </ProgressBar>
      ) : null;
    }

    const { blocked, count, examples } = result;
    const details = examples.map(
      ({ relativePath, bytes, characters }) =>
        `${relativePath} (${characters} characters, ${bytes} bytes)`
    );

    if (count > examples.length) {
      details.push(`… and ${count - examples.length} more`);
    }

    const message = blocked
      ? `Shorten names to ${KALAM_NAME_CHARACTERS} characters or fewer for Kalam, including the extension. Some devices also limit names to ${ANDROID_NAME_BYTES} UTF-8 bytes.`
      : `Some Android devices limit each name to ${ANDROID_NAME_BYTES} UTF-8 bytes, including the extension. These items may fail to upload. Shorten the names or upload anyway.`;
    const body = (
      <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {`${message}\n\n${details.join('\n')}`}
      </span>
    );

    return blocked ? (
      <Notification
        trigger
        fullWidthDialog
        maxWidthDialog="sm"
        titleText="Shorten names before uploading"
        bodyText={body}
        onClickHandler={this._cancel}
      />
    ) : (
      <Confirm
        trigger
        fullWidthDialog
        maxWidthDialog="sm"
        titleText="Some names may be too long for this device"
        bodyText={body}
        btnNegativeText="Cancel"
        btnPositiveText="Upload Anyway"
        focusCancel
        onClickHandler={onComplete}
      />
    );
  }
}

export default UploadNameCheck;
