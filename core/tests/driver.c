/* Sends each line of standard input to a library and prints the answers.   driver <library> <font> */
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
int main(int n, char **v) {
  void *h = dlopen(v[1], RTLD_NOW);
  if (!h) return puts(dlerror()), 1;
  unsigned char *(*call)(const char *, size_t) = dlsym(h, "fi_call");
  void (*release)(void *, size_t) = dlsym(h, "fi_free");
  int (*font)(const char *, size_t, const char *, size_t) = dlsym(h, "fi_load_font");
  FILE *f = fopen(v[2], "rb");
  char *data = malloc(1 << 25), *line = NULL;
  if (font("lm", 2, data, fread(data, 1, 1 << 25, f)) != 1) return 2;
  size_t room = 0;
  ssize_t k;
  while ((k = getline(&line, &room, stdin)) > 0) {
    unsigned char *a = call(line, k);
    unsigned size = a[0] | a[1] << 8 | a[2] << 16 | (unsigned)a[3] << 24;
    fwrite(a + 4, 1, size, stdout);
    putchar('\n');
    release(a, size + 4);
  }
  return 0;
}
