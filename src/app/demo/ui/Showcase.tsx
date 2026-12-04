"use client";

import { useState, type ReactNode } from "react";
import { Bell, Library, Moon, MoreVertical, Music, Settings, Sun, Trophy } from "lucide-react";
import AppShell from "@/components/shell/AppShell";
import { Badge, CountBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/checkbox";
import { ChipGroup } from "@/components/ui/chip";
import { Collapsible } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input, Textarea } from "@/components/ui/input";
import { RadioCards } from "@/components/ui/radio-cards";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Progress, StatTile } from "@/components/ui/stat-tile";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/use-toast";
import { TEAM_COLORS } from "@/lib/teamColors";

const variants = ["default", "secondary", "outline", "ghost", "destructive", "link"] as const;
const genres = ["Pop", "Rock", "Disco", "Hip-hop", "Metal", "Jazz"].map((value) => ({ value, label: value }));
const longList = Array.from({ length: 40 }, (_, i) => ({ value: String(1985 + i), label: `Slágerek ${1985 + i}`, hint: "40 dal" }));

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-3 overflow-visible p-5">
      <h2 className="t-section">{title}</h2>
      {children}
    </Card>
  );
}

export default function Showcase() {
  const [team, setTeam] = useState<string>(TEAM_COLORS[0]);
  const [list, setList] = useState("");
  const [volume, setVolume] = useState([60]);
  const [years, setYears] = useState([1980, 2010]);
  const [count, setCount] = useState<number | null>(10);
  const [chosen, setChosen] = useState(["Pop"]);
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [rule, setRule] = useState<"a" | "b">("a");
  const [score, setScore] = useState(7);

  return (
    <AppShell title="UI-elemek" back="/" width="wide">
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Block title="Gombok">
          <div className="flex flex-wrap items-center gap-3">
            {variants.map((variant) => <Button key={variant} variant={variant}>{variant}</Button>)}
            <Button disabled>disabled</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="xs">xs</Button><Button size="sm">sm</Button><Button>alap</Button><Button size="lg">lg</Button><Button size="xl">xl</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <IconButton label="Beállítások"><Settings /></IconButton>
            <IconButton label="Értesítések" variant="outline"><Bell /></IconButton>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Menü"><MoreVertical /></Button></DropdownMenuTrigger>
              <DropdownMenuContent className="w-48">
                <DropdownMenuItem><Music />Dalcsere</DropdownMenuItem>
                <DropdownMenuItem><Settings />Beállítások</DropdownMenuItem>
                <DropdownMenuItem variant="destructive">Kilépés</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Badge>alap</Badge><Badge variant="secondary">lila</Badge><Badge variant="soft">halvány</Badge><Badge variant="outline">keret</Badge>
            <CountBadge count={3} />
          </div>
        </Block>

        <Block title="Lenyíló listák">
          <Field label="Csapatszín">
            <Select value={team} onValueChange={setTeam} options={TEAM_COLORS.slice(0, 6).map((color, i) => ({ value: color, label: `Csapat ${i + 1}`, color }))} />
          </Field>
          <Field label="Lejátszási lista (kereshető)">
            <Select value={list} onValueChange={setList} placeholder="Válassz listát" options={[{ group: "Saját", options: longList.slice(0, 8) }, { group: "Kiemeltek", options: longList.slice(8) }]} />
          </Field>
          <Field label="Hibás mező" error="Ezt ki kell tölteni.">
            <Select placeholder="Válassz" value="" options={genres} />
          </Field>
          <Field label="Letiltva"><Select disabled options={genres} /></Field>
        </Block>

        <Block title="Mezők">
          <Field label="Csapatnév" hint="Legfeljebb 120 karakter."><Input placeholder="Új csapat" /></Field>
          <Field label="Indoklás"><Textarea placeholder="Írd le…" /></Field>
          <Field label="Dalok száma"><Stepper value={count} min={1} max={99} nullable onChange={setCount} decreaseLabel="Kevesebb" increaseLabel="Több" placeholder="Nincs korlát" /></Field>
        </Block>

        <Block title="Kapcsolók és választók">
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-bold">Hangjelzések<Switch defaultChecked /></label>
          <CheckboxField defaultChecked>Megosztás a barátaimmal</CheckboxField>
          <CheckboxField>Saját másolat engedélyezése</CheckboxField>
          <SegmentedControl label="Téma" value={theme} onValueChange={setTheme}
            options={[{ value: "light", label: "Világos", icon: <Sun /> }, { value: "dark", label: "Sötét", icon: <Moon /> }]} />
          <RadioCards label="Szabály" value={rule} onValueChange={setRule}
            options={[{ value: "a", label: "Azonnali befejezés", hint: "A játék rögtön véget ér." }, { value: "b", label: "Utolsó kör", hint: "Mindenki ugyanannyiszor kerül sorra." }]} />
          <ChipGroup label="Műfajok" options={genres} selected={chosen} onChange={setChosen} allLabel="Mind" noneLabel="Egyik sem" />
        </Block>

        <Block title="Csúszkák">
          <Field label={`Hangerő · ${volume[0]}%`}><Slider labels={["Hangerő"]} value={volume} onValueChange={setVolume} step={5} format={(v) => v + "%"} /></Field>
          <Field label={`Évek · ${years[0]}–${years[1]}`}><Slider labels={["Ettől", "Eddig"]} value={years} onValueChange={setYears} min={1950} max={2026} /></Field>
        </Block>

        <Block title="Fülek és lenyíló blokk">
          <Tabs defaultValue="history">
            <TabsList>
              <TabsTrigger value="history"><Trophy />Előzmények</TabsTrigger>
              <TabsTrigger value="lists"><Library />Listák</TabsTrigger>
              <TabsTrigger value="account">Fiók</TabsTrigger>
            </TabsList>
            <TabsContent value="history" className="text-sm font-semibold">Korábbi játékok.</TabsContent>
            <TabsContent value="lists" className="text-sm font-semibold">Saját listák.</TabsContent>
            <TabsContent value="account" className="text-sm font-semibold">Fiókadatok.</TabsContent>
          </Tabs>
          <Collapsible title="Mentett beállítások">
            <Button variant="outline">Péntek este betöltése</Button>
            <Button variant="outline">Gyors parti betöltése</Button>
          </Collapsible>
        </Block>

        <Block title="Felugró rétegek">
          <div className="flex flex-wrap gap-3">
            <Dialog>
              <DialogTrigger asChild><Button>Párbeszédablak</Button></DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogTitle>Biztosan kilépsz?</DialogTitle>
                <DialogDescription>A játék állása elveszik.</DialogDescription>
                <Field label="Lista"><Select options={longList} /></Field>
                <DialogFooter showCloseButton><Button variant="destructive">Kilépés</Button></DialogFooter>
              </DialogContent>
            </Dialog>
            <Sheet>
              <SheetTrigger asChild><Button variant="secondary">Alsó lap</Button></SheetTrigger>
              <SheetContent side="bottom">
                <SheetHeader><SheetTitle>Csapatok</SheetTitle><SheetDescription>A fogantyút lehúzva bezárható.</SheetDescription></SheetHeader>
              </SheetContent>
            </Sheet>
            <Button variant="outline" onClick={() => toast("Partibeállítás mentve.")}>Értesítés</Button>
          </div>
        </Block>

        <Block title="Statisztika és töltés">
          <div className="grid grid-cols-3 gap-2">
            <StatTile label="Játék" value={42} icon={<Music />} />
            <StatTile label="Találat" value={score} icon={<Trophy />} />
            <StatTile label="Arány" value="68%" />
          </div>
          <Progress label="Haladás" value={score} max={10} />
          <Button variant="outline" size="sm" className="w-fit" onClick={() => setScore((score + 1) % 11)}>Pont hozzáadása</Button>
          <Skeleton className="h-10" />
          <EmptyState icon={Library} title="Még nincs saját listád" description="Válogass dalokat a szerkesztőben." />
        </Block>
      </div>
    </AppShell>
  );
}
