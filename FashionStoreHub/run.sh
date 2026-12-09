#!/bin/bash
# Mac / Linux:   ./run.sh setup   (first time only: creates the database)
#                ./run.sh         (starts the website)
cd "$(dirname "$0")"
mkdir -p out
javac -encoding UTF-8 -cp "lib/*" -d out src/com/fashionhub/*.java || exit 1
if [ "$1" = "setup" ]; then
  java -cp "out:lib/*" com.fashionhub.Main --setup
else
  java -cp "out:lib/*" com.fashionhub.Main
fi
