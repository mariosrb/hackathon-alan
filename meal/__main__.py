"""Try a photo from the command line: python -m meal photo.jpg"""
import sys

from .service import MealStore, debug_dump

if __name__ == "__main__":
    meal = MealStore().analyze_photo(open(sys.argv[1], "rb").read())
    print(debug_dump(meal))
