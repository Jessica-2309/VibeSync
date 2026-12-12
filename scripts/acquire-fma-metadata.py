from hashlib import sha1
from pathlib import Path
from shutil import copyfileobj
from urllib.request import Request, urlopen
from zipfile import ZipFile
import os


ROOT = Path(__file__).resolve().parents[1]
DOWNLOAD_DIR = ROOT / "data" / "downloads"
SOURCE_DIR = ROOT / "data" / "source" / "fma_metadata"
ARCHIVE = DOWNLOAD_DIR / "fma_metadata.zip"
PARTIAL_ARCHIVE = DOWNLOAD_DIR / "fma_metadata.zip.part"
ARCHIVE_URL = "https://os.unil.cloud.switch.ch/fma/fma_metadata.zip"
EXPECTED_SHA1 = "f0df49ffe5f2a6008d7dc83c6915b31835dfe733"
METADATA_FILES = (
    "fma_metadata/tracks.csv",
    "fma_metadata/echonest.csv",
    "fma_metadata/genres.csv",
)


def file_sha1(path: Path) -> str:
    digest = sha1()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download_archive() -> None:
    DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)

    if ARCHIVE.exists():
        actual = file_sha1(ARCHIVE)
        if actual != EXPECTED_SHA1:
            raise RuntimeError(
                f"Existing archive checksum mismatch: expected {EXPECTED_SHA1}, got {actual}"
            )
        print(f"Using verified archive: {ARCHIVE}")
        return

    if PARTIAL_ARCHIVE.exists() and file_sha1(PARTIAL_ARCHIVE) == EXPECTED_SHA1:
        os.replace(PARTIAL_ARCHIVE, ARCHIVE)
        print(f"Recovered and verified complete partial archive: {ARCHIVE}")
        return

    offset = PARTIAL_ARCHIVE.stat().st_size if PARTIAL_ARCHIVE.exists() else 0
    headers = {"Range": f"bytes={offset}-"} if offset else {}
    request = Request(ARCHIVE_URL, headers=headers)
    with urlopen(request, timeout=60) as response:
        is_resuming = offset > 0 and response.status == 206
        if offset and not is_resuming:
            offset = 0
        mode = "ab" if is_resuming else "wb"
        received = offset
        with PARTIAL_ARCHIVE.open(mode) as destination:
            while chunk := response.read(1024 * 1024):
                destination.write(chunk)
                received += len(chunk)
                if received // (50 * 1024 * 1024) != (received - len(chunk)) // (
                    50 * 1024 * 1024
                ):
                    print(f"Downloaded {received // (1024 * 1024)} MiB")

    actual = file_sha1(PARTIAL_ARCHIVE)
    if actual != EXPECTED_SHA1:
        raise RuntimeError(
            f"Archive checksum mismatch: expected {EXPECTED_SHA1}, got {actual}. "
            f"The partial file is retained at {PARTIAL_ARCHIVE}."
        )

    os.replace(PARTIAL_ARCHIVE, ARCHIVE)
    print(f"Downloaded and verified {ARCHIVE}")


def extract_metadata() -> None:
    SOURCE_DIR.mkdir(parents=True, exist_ok=True)
    with ZipFile(ARCHIVE) as archive:
        available = set(archive.namelist())
        missing = set(METADATA_FILES) - available
        if missing:
            raise RuntimeError(f"FMA archive is missing expected files: {sorted(missing)}")

        for member in METADATA_FILES:
            destination = SOURCE_DIR / Path(member).name
            partial = destination.with_suffix(destination.suffix + ".part")
            with archive.open(member) as source, partial.open("wb") as target:
                copyfileobj(source, target)
            os.replace(partial, destination)
            print(f"Extracted metadata: {destination.relative_to(ROOT)}")


if __name__ == "__main__":
    download_archive()
    extract_metadata()
